// F18 — pesanan wisatawan dari portal, langsung ke agen desa (tanpa akun dan tanpa pembayaran online).
import { randomUUID } from "crypto";
import { prisma } from "./db";
import { audit, notify } from "./audit";
import { HttpError, type Session } from "./auth";
import { activeTariff, rand, roomsUsed, validateBasics, type Ctx, type Tx } from "./reservations";
import { quote } from "./tariff";
import { rupiah, startOfDay, tanggal } from "./format";

export type BookingInput = {
  homestayId: string; agentId?: string; guestName: string; guestPhone: string; guestCount: number; rooms: number;
  checkIn: string; checkOut: string; note?: string;
};

const MAX_OPEN_PER_PHONE = 3;
const MAX_NIGHTS = 30;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isDate = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export async function createBooking(input: BookingInput) {
  if (!isDate(input.checkIn) || !isDate(input.checkOut)) throw new HttpError(400, "Tanggal datang dan pulang wajib diisi.");
  const guestName = str(input.guestName, 80);
  const guestPhone = str(input.guestPhone, 25).replace(/[\s-]/g, "");
  const { guestCount, rooms } = input;
  validateBasics({ guestName, guestPhone, guestCount, checkIn: input.checkIn, checkOut: input.checkOut });
  const today = startOfDay(new Date());
  const checkIn = startOfDay(input.checkIn), checkOut = startOfDay(input.checkOut);
  if (checkIn < today) throw new HttpError(400, "Tanggal datang sudah lewat.");
  if (checkOut.getTime() - checkIn.getTime() > MAX_NIGHTS * 86_400_000) throw new HttpError(400, `Maksimal ${MAX_NIGHTS} malam per pesanan.`);

  return prisma.$transaction(async (tx) => {
    const h = await tx.homestay.findUnique({ where: { id: str(input.homestayId, 60) } });
    if (!h || h.status !== "ACTIVE") throw new HttpError(404, "Homestay tidak ditemukan.");
    if (!Number.isInteger(rooms) || rooms < 1 || rooms > h.rooms) throw new HttpError(400, `Jumlah kamar harus 1 sampai ${h.rooms}.`);
    if (guestCount > h.capacity) throw new HttpError(422, `${h.name} maksimal ${h.capacity} tamu.`);
    if ((await roomsUsed(tx, h.id, checkIn, checkOut)) + rooms > h.rooms) throw new HttpError(409, "Kamar penuh pada tanggal itu. Coba tanggal lain.");

    const agents = await tx.user.findMany({ where: { role: "AGENT", active: true, kecamatanId: h.kecamatanId }, orderBy: { name: "asc" } });
    const agent = input.agentId ? agents.find((a) => a.id === input.agentId) : agents[0];
    if (!agent) throw new HttpError(409, "Belum ada agen yang melayani homestay ini.");
    const open = await tx.bookingRequest.count({ where: { guestPhone, status: "NEW", checkIn: { gte: today } } });
    if (open >= MAX_OPEN_PER_PHONE) throw new HttpError(429, `Masih ada ${open} pesanan Anda yang menunggu jawaban agen.`);

    const { cfg, seasons } = await activeTariff(tx);
    const total = quote(h, checkIn, checkOut, rooms, cfg, seasons).total;
    const b = await tx.bookingRequest.create({
      data: {
        code: `PS-${rand(6)}`, token: randomUUID(), homestayId: h.id, agentId: agent.id, guestName, guestPhone, guestCount, rooms,
        checkIn, checkOut, estimatedTotal: total, note: str(input.note, 300) || null,
      },
    });
    const when = `${tanggal(checkIn)}–${tanggal(checkOut)}`;
    await notify({ channel: "WA", to: agent.phone, message: `DesaWisata: pesanan baru ${b.code} dari ${guestName} di ${h.name}, ${when}, ${guestCount} tamu. Buka aplikasi untuk menerima atau menolak.`, refType: "BookingRequest", refId: b.id }, tx);
    await notify({ channel: "WA", to: guestPhone, message: `Halo ${guestName}, pesanan ${b.code} di ${h.name} (${when}, perkiraan ${rupiah(total)}) sudah dikirim ke agen ${agent.name}. Pantau status: /pesan/${b.token}`, refType: "BookingRequest", refId: b.id }, tx);
    await audit({ action: "booking.create", entity: "BookingRequest", entityId: b.id, data: { code: b.code, total } }, tx);
    return b;
  });
}

export async function rejectBooking(tx: Tx, actor: Session, id: string, reason: string | undefined, ctx: Ctx = {}) {
  const b = await tx.bookingRequest.findUnique({ where: { id }, include: { homestay: true } });
  if (!b || b.agentId !== actor.uid) throw new HttpError(404, "Pesanan tidak ditemukan.");
  if (b.status !== "NEW") throw new HttpError(409, "Pesanan ini sudah dijawab.");
  const why = reason || "Kamar tidak tersedia";
  await tx.bookingRequest.update({ where: { id }, data: { status: "REJECTED", rejectReason: why, respondedAt: new Date() } });
  await notify({ channel: "WA", to: b.guestPhone, message: `Halo ${b.guestName}, maaf, pesanan ${b.code} di ${b.homestay.name} belum bisa diterima: ${why}.`, refType: "BookingRequest", refId: id }, tx);
  await audit({ actorId: actor.uid, action: "booking.reject", entity: "BookingRequest", entityId: id, data: { reason: why }, deviceId: ctx.deviceId, source: ctx.source }, tx);
  return { warnings: [] as string[] };
}
