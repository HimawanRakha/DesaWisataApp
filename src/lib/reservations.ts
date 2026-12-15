// Layanan domain reservasi (F02, F04, F05, F06, F08) — dipakai oleh REST API dan engine sinkronisasi.
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { audit, notify } from "./audit";
import { HttpError, type Session } from "./auth";
import { parseTariff, quote, type SeasonRow } from "./tariff";
import { nightsBetween, rupiah, startOfDay, tanggal } from "./format";

export type Tx = Prisma.TransactionClient;
export type Ctx = { deviceId?: string | null; source?: "ONLINE" | "OFFLINE_SYNC" };

export const rand = (n: number, alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789") =>
  Array.from({ length: n }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");

/** Kode OTP acak. Untuk demo, isi DEMO_OTP (6 angka) agar semua kode sama; kosongkan di produksi. */
const newOtp = () => (/^\d{6}$/.test(process.env.DEMO_OTP ?? "") ? process.env.DEMO_OTP! : rand(6, "0123456789"));

export async function activeTariff(tx: Tx | typeof prisma = prisma) {
  const row = await tx.tariffConfig.findFirst({ where: { active: true }, orderBy: { version: "desc" } });
  if (!row) throw new HttpError(500, "Formula tarif belum disahkan.");
  const seasons = await tx.season.findMany({ orderBy: { startDate: "asc" } });
  return { cfg: parseTariff(row), seasons: seasons as SeasonRow[] };
}

async function getSetting(tx: Tx, key: string, fallback: number) {
  const s = await tx.appSetting.findUnique({ where: { key } });
  return s ? Number(s.value) : fallback;
}

function assertHomestayAccess(actor: Session, h: { ownerId: string; kecamatanId: string }) {
  if (actor.role === "OWNER" && h.ownerId !== actor.uid) throw new HttpError(403, "Homestay ini bukan milik Anda.");
  if (actor.role === "AGENT" && h.kecamatanId !== actor.kecamatanId)
    throw new HttpError(403, "Homestay ini di luar wilayah layanan Anda.");
  if (actor.role === "FINANCE" || actor.role === "INSPECTOR") throw new HttpError(403, "Peran Anda tidak mencatat reservasi.");
}

async function loadForActor(tx: Tx, actor: Session, id: string) {
  const r = await tx.reservation.findUnique({ where: { id }, include: { homestay: { include: { owner: true } } } });
  if (!r) throw new HttpError(404, "Reservasi tidak ditemukan.");
  assertHomestayAccess(actor, r.homestay);
  return r;
}

/** Kamar terpakai pada rentang tanggal (reservasi aktif yang tumpang tindih). */
export async function roomsUsed(tx: Tx, homestayId: string, checkIn: Date, checkOut: Date, excludeId?: string) {
  const rows = await tx.reservation.findMany({
    where: {
      homestayId,
      id: excludeId ? { not: excludeId } : undefined,
      status: { in: ["PENDING_OTP", "CONFIRMED", "CHECKED_IN"] },
      checkIn: { lt: checkOut },
      checkOut: { gt: checkIn },
    },
    select: { rooms: true },
  });
  return rows.reduce((s, r) => s + r.rooms, 0);
}

/** F08 — daya dukung desa: tamu menginap per malam di kecamatan vs batas. */
export async function villageLoad(tx: Tx | typeof prisma, kecamatanId: string, checkIn: Date, checkOut: Date, excludeId?: string) {
  const k = await tx.kecamatan.findUniqueOrThrow({ where: { id: kecamatanId } });
  const rows = await tx.reservation.findMany({
    where: {
      homestay: { kecamatanId },
      id: excludeId ? { not: excludeId } : undefined,
      status: { in: ["PENDING_OTP", "CONFIRMED", "CHECKED_IN"] },
      checkIn: { lt: checkOut },
      checkOut: { gt: checkIn },
    },
    select: { checkIn: true, checkOut: true, guestCount: true, actualGuestCount: true },
  });
  let peak = 0;
  for (let d = startOfDay(checkIn); d < checkOut; d = new Date(d.getTime() + 86_400_000)) {
    const n = rows
      .filter((r) => r.checkIn <= d && r.checkOut > d)
      .reduce((s, r) => s + (r.actualGuestCount ?? r.guestCount), 0);
    peak = Math.max(peak, n);
  }
  return { peak, limit: k.dailyGuestCapacity, name: k.name };
}

export type CreateInput = {
  id: string;
  homestayId: string;
  guestName: string;
  guestPhone: string;
  guestCount: number;
  rooms?: number;
  checkIn: string;
  checkOut: string;
  viaAgentId?: string | null; // pemilik mencatat tamu yang datang lewat agen
  requestId?: string | null; // agen menerima pesanan wisatawan dari portal
};

export function validateBasics(i: { guestName: string; guestPhone: string; guestCount: number; checkIn: string | Date; checkOut: string | Date }) {
  if (!i.guestName?.trim()) throw new HttpError(400, "Nama tamu wajib diisi.");
  if (!/^\+?\d{8,15}$/.test((i.guestPhone || "").replace(/[\s-]/g, ""))) throw new HttpError(400, "Nomor HP tamu tidak valid.");
  if (!Number.isInteger(i.guestCount) || i.guestCount < 1) throw new HttpError(400, "Jumlah tamu minimal 1.");
  if (nightsBetween(i.checkIn, i.checkOut) < 1) throw new HttpError(400, "Tanggal pulang harus setelah tanggal datang.");
}

export async function createReservation(tx: Tx, actor: Session, input: CreateInput, ctx: Ctx = {}) {
  const exists = await tx.reservation.findUnique({ where: { id: input.id } });
  if (exists) return { reservation: exists, warnings: [] as string[], duplicate: true };

  if (input.requestId) {
    const q = await tx.bookingRequest.findUnique({ where: { id: input.requestId } });
    if (!q || q.agentId !== actor.uid) throw new HttpError(404, "Pesanan tidak ditemukan.");
    if (q.status !== "NEW") throw new HttpError(409, "Pesanan ini sudah dijawab.");
    // Data diambil dari pesanan asli wisatawan, bukan dari kiriman perangkat.
    input = {
      id: input.id, requestId: q.id, homestayId: q.homestayId, guestName: q.guestName, guestPhone: q.guestPhone,
      guestCount: q.guestCount, rooms: q.rooms, checkIn: q.checkIn.toISOString(), checkOut: q.checkOut.toISOString(),
    };
  }
  validateBasics(input);

  const h = await tx.homestay.findUnique({ where: { id: input.homestayId }, include: { owner: true } });
  if (!h || h.status !== "ACTIVE") throw new HttpError(404, "Homestay tidak ditemukan atau sedang dibekukan.");
  assertHomestayAccess(actor, h);

  const rooms = Math.max(1, input.rooms ?? 1);
  const checkIn = startOfDay(input.checkIn);
  const checkOut = startOfDay(input.checkOut);

  if (input.guestCount > h.capacity)
    throw new HttpError(422, `Melebihi kapasitas terdaftar: ${h.name} maksimal ${h.capacity} tamu.`);
  const used = await roomsUsed(tx, h.id, checkIn, checkOut);
  if (used + rooms > h.rooms)
    throw new HttpError(409, `Kamar penuh pada tanggal itu (${used}/${h.rooms} kamar terpakai).`);

  const warnings: string[] = [];
  const v = await villageLoad(tx, h.kecamatanId, checkIn, checkOut);
  if (v.peak + input.guestCount > v.limit)
    warnings.push(`Daya dukung ${v.name} terlampaui: ${v.peak + input.guestCount}/${v.limit} tamu per malam.`);

  const { cfg, seasons } = await activeTariff(tx);
  const q = quote({ roomClass: h.roomClass, facilities: h.facilities }, checkIn, checkOut, rooms, cfg, seasons);

  const isAgent = actor.role === "AGENT";
  const agentId = isAgent ? actor.uid : input.viaAgentId || null;
  const code = `DW-${String(checkIn.getFullYear()).slice(2)}${String(checkIn.getMonth() + 1).padStart(2, "0")}-${rand(4)}`;

  const r = await tx.reservation.create({
    data: {
      id: input.id,
      code,
      qrToken: rand(16, "abcdefghijkmnpqrstuvwxyz23456789"),
      homestayId: h.id,
      guestName: input.guestName.trim(),
      guestPhone: input.guestPhone.replace(/[\s-]/g, ""),
      guestCount: input.guestCount,
      rooms,
      checkIn,
      checkOut,
      nights: q.nights,
      pricePerNight: q.pricePerNight,
      totalAmount: q.total,
      commission: q.commission,
      channel: agentId ? "AGENT" : "DIRECT",
      agentId,
      createdById: actor.uid,
      assisted: isAgent,
      status: isAgent ? "PENDING_OTP" : "CONFIRMED",
      source: ctx.source ?? "ONLINE",
      deviceId: ctx.deviceId ?? null,
    },
  });

  if (input.requestId)
    await tx.bookingRequest.update({ where: { id: input.requestId }, data: { status: "ACCEPTED", respondedAt: new Date(), reservationId: r.id } });

  if (isAgent) {
    const otp = newOtp();
    await tx.otp.create({
      data: { reservationId: r.id, code: otp, phone: h.owner.phone, expiresAt: new Date(Date.now() + 24 * 3600_000) },
    });
    await notify(
      {
        to: h.owner.phone,
        message: `DesaWisata: Agen ${actor.name} mencatat tamu ${r.guestName} (${r.guestCount} org, ${tanggal(checkIn)}) di ${h.name}. Kode OTP: ${otp}. Sebutkan kode ini ke agen bila benar.`,
        refType: "Reservation",
        refId: r.id,
      },
      tx,
    );
  } else {
    await notify(
      {
        channel: "WA",
        to: r.guestPhone,
        message: `Halo ${r.guestName}, reservasi ${r.code} di ${h.name} tercatat: ${tanggal(checkIn)}–${tanggal(checkOut)}, ${r.guestCount} tamu, total ${rupiah(r.totalAmount)}. Cek keaslian: /verifikasi/${r.qrToken}`,
        refType: "Reservation",
        refId: r.id,
      },
      tx,
    );
  }

  await audit({ actorId: actor.uid, action: "reservation.create", entity: "Reservation", entityId: r.id, data: { code, total: q.total, warnings }, deviceId: ctx.deviceId, source: ctx.source }, tx);
  return { reservation: r, warnings, duplicate: false };
}

export type UpdateInput = Partial<Pick<CreateInput, "guestName" | "guestPhone" | "guestCount" | "checkIn" | "checkOut" | "rooms">>;

export async function updateReservation(tx: Tx, actor: Session, id: string, patch: UpdateInput, baseVersion: number | undefined, ctx: Ctx = {}) {
  const r = await loadForActor(tx, actor, id);
  // Aturan prioritas konflik (ADR-01): pembatalan > perubahan > pembuatan.
  if (r.status === "CANCELLED")
    throw new HttpError(409, "Perubahan ditolak: reservasi sudah dibatalkan di perangkat lain.");
  if (!["CONFIRMED", "PENDING_OTP"].includes(r.status))
    throw new HttpError(409, "Reservasi yang sudah check-in/selesai tidak dapat diubah.");
  const conflict = baseVersion !== undefined && baseVersion < r.version
    ? `Diubah bersamaan dari perangkat lain (versi ${baseVersion} → ${r.version}); perubahan terakhir dipakai.`
    : null;

  const next = {
    guestName: patch.guestName ?? r.guestName,
    guestPhone: patch.guestPhone ?? r.guestPhone,
    guestCount: patch.guestCount ?? r.guestCount,
    rooms: patch.rooms ?? r.rooms,
    checkIn: patch.checkIn ? startOfDay(patch.checkIn) : r.checkIn,
    checkOut: patch.checkOut ? startOfDay(patch.checkOut) : r.checkOut,
  };
  validateBasics(next);
  if (next.guestCount > r.homestay.capacity)
    throw new HttpError(422, `Melebihi kapasitas terdaftar: maksimal ${r.homestay.capacity} tamu.`);
  const used = await roomsUsed(tx, r.homestayId, next.checkIn, next.checkOut, r.id);
  if (used + next.rooms > r.homestay.rooms) throw new HttpError(409, "Kamar penuh pada tanggal baru.");

  const { cfg, seasons } = await activeTariff(tx);
  const q = quote({ roomClass: r.homestay.roomClass, facilities: r.homestay.facilities }, next.checkIn, next.checkOut, next.rooms, cfg, seasons);
  const updated = await tx.reservation.update({
    where: { id },
    data: { ...next, nights: q.nights, pricePerNight: q.pricePerNight, totalAmount: q.total, commission: q.commission, version: { increment: 1 }, conflict },
  });
  await audit({ actorId: actor.uid, action: "reservation.update", entity: "Reservation", entityId: id, data: { patch, conflict }, deviceId: ctx.deviceId, source: ctx.source }, tx);
  return { reservation: updated, warnings: conflict ? [conflict] : [] };
}

export async function cancelReservation(tx: Tx, actor: Session, id: string, reason: string | undefined, ctx: Ctx = {}) {
  const r = await loadForActor(tx, actor, id);
  if (r.status === "CANCELLED") return { reservation: r, warnings: [] };
  if (r.status === "CHECKED_IN" || r.status === "CHECKED_OUT")
    throw new HttpError(409, "Tamu sudah check-in; reservasi tidak dapat dibatalkan.");
  const updated = await tx.reservation.update({
    where: { id },
    data: { status: "CANCELLED", cancelReason: reason || "Dibatalkan", version: { increment: 1 } },
  });
  await notify({ channel: "WA", to: r.guestPhone, message: `Reservasi ${r.code} di ${r.homestay.name} dibatalkan. ${reason ?? ""}`.trim(), refType: "Reservation", refId: id }, tx);
  await audit({ actorId: actor.uid, action: "reservation.cancel", entity: "Reservation", entityId: id, data: { reason }, deviceId: ctx.deviceId, source: ctx.source }, tx);
  return { reservation: updated, warnings: [] };
}

export async function confirmOtp(tx: Tx, actor: Session, id: string, code: string | undefined, ctx: Ctx = {}) {
  const r = await loadForActor(tx, actor, id);
  if (r.status !== "PENDING_OTP") return { reservation: r, warnings: [] };
  if (actor.role !== "OWNER") {
    const otp = await tx.otp.findFirst({ where: { reservationId: id, usedAt: null }, orderBy: { createdAt: "desc" } });
    if (!otp || otp.code !== (code || "").trim()) throw new HttpError(422, "Kode OTP salah. Minta pemilik membaca ulang SMS.");
    if (otp.expiresAt < new Date()) throw new HttpError(422, "Kode OTP kedaluwarsa. Kirim ulang OTP.");
    await tx.otp.update({ where: { id: otp.id }, data: { usedAt: new Date() } });
  }
  const updated = await tx.reservation.update({
    where: { id },
    data: { status: "CONFIRMED", otpConfirmedAt: new Date(), version: { increment: 1 } },
  });
  await notify({ channel: "WA", to: r.guestPhone, message: `Halo ${r.guestName}, reservasi ${r.code} di ${r.homestay.name} sudah dikonfirmasi pemilik. Cek keaslian: /verifikasi/${r.qrToken}`, refType: "Reservation", refId: id }, tx);
  await audit({ actorId: actor.uid, action: "reservation.confirm_otp", entity: "Reservation", entityId: id, data: { by: actor.role }, deviceId: ctx.deviceId, source: ctx.source }, tx);
  return { reservation: updated, warnings: [] };
}

export async function resendOtp(tx: Tx, actor: Session, id: string) {
  const r = await loadForActor(tx, actor, id);
  if (r.status !== "PENDING_OTP") throw new HttpError(409, "Reservasi ini tidak menunggu OTP.");
  const otp = newOtp();
  await tx.otp.create({ data: { reservationId: id, code: otp, phone: r.homestay.owner.phone, expiresAt: new Date(Date.now() + 24 * 3600_000) } });
  await notify({ to: r.homestay.owner.phone, message: `DesaWisata: kode OTP baru untuk tamu ${r.guestName} di ${r.homestay.name}: ${otp}.`, refType: "Reservation", refId: id }, tx);
  await audit({ actorId: actor.uid, action: "reservation.resend_otp", entity: "Reservation", entityId: id }, tx);
}

export async function checkIn(tx: Tx, actor: Session, id: string, actualGuestCount: number | undefined, ctx: Ctx = {}) {
  const r = await loadForActor(tx, actor, id);
  if (r.status === "CHECKED_IN") return { reservation: r, warnings: [] };
  if (r.status === "PENDING_OTP") throw new HttpError(409, "Reservasi belum dikonfirmasi pemilik (OTP).");
  if (r.status !== "CONFIRMED") throw new HttpError(409, "Reservasi tidak bisa check-in pada status ini.");
  const actual = actualGuestCount && actualGuestCount > 0 ? actualGuestCount : r.guestCount;
  const warnings: string[] = [];
  if (actual > r.homestay.capacity) {
    warnings.push(`Tamu aktual ${actual} orang melebihi kapasitas ${r.homestay.capacity}. Tercatat untuk petugas mutu.`);
    await audit({ actorId: actor.uid, action: "capacity.overcapacity", entity: "Homestay", entityId: r.homestayId, data: { reservation: r.code, actual, capacity: r.homestay.capacity } }, tx);
  }
  const updated = await tx.reservation.update({
    where: { id },
    data: { status: "CHECKED_IN", actualGuestCount: actual, checkedInAt: new Date(), version: { increment: 1 } },
  });
  await audit({ actorId: actor.uid, action: "reservation.check_in", entity: "Reservation", entityId: id, data: { actual }, deviceId: ctx.deviceId, source: ctx.source }, tx);
  return { reservation: updated, warnings };
}

export async function checkOut(tx: Tx, actor: Session, id: string, ctx: Ctx = {}) {
  const r = await loadForActor(tx, actor, id);
  if (r.status === "CHECKED_OUT") return { reservation: r, warnings: [] };
  if (r.status !== "CHECKED_IN") throw new HttpError(409, "Tamu belum check-in.");
  const now = new Date();
  const updated = await tx.reservation.update({
    where: { id },
    data: { status: "CHECKED_OUT", checkedOutAt: now, version: { increment: 1 } },
  });
  // F06 — check-out memicu proses pembayaran ke pemilik.
  const amount = r.totalAmount - r.commission;
  const va = `8808${r.homestay.code.replace(/\D/g, "").padStart(4, "0")}${String(Date.now()).slice(-6)}`;
  await tx.payout.create({
    data: { reservationId: id, homestayId: r.homestayId, amount, vaNumber: va, checkoutAt: now },
  });
  if (r.agentId) {
    const sharePct = await getSetting(tx, "agentCommissionSharePct", 40);
    await tx.agentFee.create({ data: { agentId: r.agentId, reservationId: id, amount: Math.round((r.commission * sharePct) / 100), kind: "COMMISSION_SHARE" } });
    if (r.assisted) {
      const { cfg } = await activeTariff(tx);
      await tx.agentFee.create({ data: { agentId: r.agentId, reservationId: id, amount: cfg.assistedFee, kind: "ASSIST_FEE" } });
    }
  }
  await notify({ to: r.homestay.owner.phone, message: `DesaWisata: tamu ${r.guestName} sudah check-out. Pembayaran ${rupiah(amount)} sedang diproses (VA ${va}). Target cair maks. 5 hari kerja.`, refType: "Reservation", refId: id }, tx);
  await audit({ actorId: actor.uid, action: "reservation.check_out", entity: "Reservation", entityId: id, data: { payout: amount, va }, deviceId: ctx.deviceId, source: ctx.source }, tx);
  return { reservation: updated, warnings: [] };
}
