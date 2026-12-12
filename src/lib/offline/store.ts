"use client";
// Outbox + sinkronisasi otomatis (ADR-01). Setiap aksi: simpan op di outbox → terapkan ke salinan lokal → kirim saat online.
import { ldb, getMeta, setMeta, uuid, deviceId, type LRequest, type LReservation, type OutboxOp, type Cached, type LocalUser } from "./db";
import { quote } from "../tariff";
import { isoDate, nightsBetween } from "../format";

let syncing: Promise<SyncSummary> | null = null;
export type SyncSummary = { ok: boolean; sent: number; rejected: number; offline?: boolean; unauthorized?: boolean; message?: string };

const isOnline = () => typeof navigator === "undefined" || navigator.onLine;

/** Simpan snapshot dari server ke HP, tanpa menimpa data yang masih menunggu kirim. */
export async function applyBootstrap(data: {
  homestays: unknown[]; reservations: LReservation[]; payouts: unknown[]; agentFees: unknown[];
  tariff: Cached["tariff"]; seasons: Cached["seasons"]; agents: Cached["agents"]; kecamatan: Cached["kecamatan"]; requests: LRequest[]; serverTime: string;
}) {
  await ldb.transaction("rw", [ldb.homestays, ldb.reservations, ldb.payouts, ldb.agentFees, ldb.requests, ldb.meta, ldb.outbox], async () => {
    const queued = await ldb.outbox.toArray();
    const pendingIds = new Set(queued.map((o) => o.entityId));
    const answered = new Set(queued.map((o) => (o.type === "booking.reject" ? o.entityId : o.payload.requestId))); // sudah dijawab, belum terkirim
    const keepLocal = (await ldb.reservations.toArray()).filter((r) => pendingIds.has(r.id));
    await ldb.homestays.clear();
    await ldb.homestays.bulkPut(data.homestays as never[]);
    await ldb.reservations.clear();
    await ldb.reservations.bulkPut(data.reservations.map((r) => ({ ...r, pending: false })));
    if (keepLocal.length) await ldb.reservations.bulkPut(keepLocal);
    await ldb.payouts.clear();
    await ldb.payouts.bulkPut(data.payouts as never[]);
    await ldb.agentFees.clear();
    await ldb.agentFees.bulkPut(data.agentFees as never[]);
    await ldb.requests.clear();
    await ldb.requests.bulkPut(data.requests.filter((q) => !answered.has(q.id)));
    await setMeta("cached", { tariff: data.tariff, seasons: data.seasons, agents: data.agents, kecamatan: data.kecamatan } satisfies Cached);
    await setMeta("lastSync", new Date().toISOString());
  });
}

export async function pull() {
  const res = await fetch("/api/sync", { cache: "no-store" });
  if (res.status === 401) throw Object.assign(new Error("401"), { status: 401 });
  if (!res.ok) throw new Error("Gagal mengambil data");
  await applyBootstrap(await res.json());
}

/** Kirim semua op di outbox. Aman diulang (idempoten di server). */
export function syncNow(): Promise<SyncSummary> {
  if (syncing) return syncing;
  syncing = (async (): Promise<SyncSummary> => {
    if (!isOnline()) return { ok: false, sent: 0, rejected: 0, offline: true };
    try {
      const ops = await ldb.outbox.orderBy("at").toArray();
      let sent = 0, rejected = 0;
      if (ops.length) {
        const res = await fetch("/api/sync", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ deviceId: await deviceId(), ops: ops.map(({ attempts: _a, lastError: _e, ...o }) => o) }),
        });
        if (res.status === 401) return { ok: false, sent: 0, rejected: 0, unauthorized: true };
        if (!res.ok) throw new Error("Server menolak permintaan sinkronisasi");
        const body = (await res.json()) as { results: { opId: string; ok: boolean; status: string; message?: string; warnings?: string[] }[]; data: Parameters<typeof applyBootstrap>[0] };
        for (const r of body.results) {
          const op = ops.find((o) => o.opId === r.opId);
          if (!op) continue;
          if (r.ok || r.status === "duplicate") {
            sent++;
            await ldb.outbox.delete(r.opId);
            await ldb.issues.filter((i) => i.entityId === op.entityId && i.type === op.type).delete();
            for (const w of r.warnings ?? []) await ldb.issues.add({ opId: r.opId, entityId: op.entityId, type: op.type, message: w, at: new Date().toISOString(), seen: false });
          } else if (r.message === "Server sibuk, akan dicoba lagi.") {
            await ldb.outbox.update(r.opId, { attempts: op.attempts + 1, lastError: r.message });
          } else {
            rejected++;
            await ldb.outbox.delete(r.opId);
            await ldb.issues.add({ opId: r.opId, entityId: op.entityId, type: op.type, message: r.message ?? "Ditolak server", at: new Date().toISOString(), seen: false });
          }
        }
        await applyBootstrap(body.data);
      } else {
        await pull();
      }
      return { ok: true, sent, rejected };
    } catch (e) {
      if ((e as { status?: number }).status === 401) return { ok: false, sent: 0, rejected: 0, unauthorized: true };
      return { ok: false, sent: 0, rejected: 0, message: e instanceof Error ? e.message : "Gagal" };
    } finally {
      setTimeout(() => (syncing = null), 0);
    }
  })();
  return syncing;
}

async function enqueue(type: string, entityId: string, payload: Record<string, unknown>, baseVersion?: number) {
  const op: OutboxOp = { opId: uuid(), type, entityId, payload, baseVersion, offline: !isOnline(), at: new Date().toISOString(), attempts: 0 };
  await ldb.outbox.put(op);
  void syncNow();
  return op;
}

export class LocalError extends Error {}

export type NewReservation = { homestayId: string; guestName: string; guestPhone: string; guestCount: number; checkIn: string; checkOut: string; rooms?: number; viaAgentId?: string | null; requestId?: string | null };

/** UC-03 / UC-04: catat tamu (berjalan penuh tanpa sinyal). */
export async function createReservationLocal(user: LocalUser, input: NewReservation) {
  const h = await ldb.homestays.get(input.homestayId);
  const cached = await getMeta<Cached>("cached");
  if (!h || !cached) throw new LocalError("Data homestay belum tersedia di HP. Sambungkan internet sekali untuk mengunduh data.");
  if (!input.guestName.trim()) throw new LocalError("Nama tamu wajib diisi.");
  if (!/^\+?\d{8,15}$/.test(input.guestPhone.replace(/[\s-]/g, ""))) throw new LocalError("Nomor HP tamu tidak valid (8–15 angka).");
  if (input.guestCount < 1) throw new LocalError("Jumlah tamu minimal 1.");
  if (input.guestCount > h.capacity) throw new LocalError(`Melebihi kapasitas terdaftar: ${h.name} maksimal ${h.capacity} tamu.`);
  if (nightsBetween(input.checkIn, input.checkOut) < 1) throw new LocalError("Tanggal pulang harus setelah tanggal datang.");
  const rooms = input.rooms ?? 1;
  const a = new Date(input.checkIn), b = new Date(input.checkOut);
  const overlapping = (await ldb.reservations.where("homestayId").equals(h.id).toArray()).filter(
    (r) => ["PENDING_OTP", "CONFIRMED", "CHECKED_IN"].includes(r.status) && new Date(r.checkIn) < b && new Date(r.checkOut) > a,
  );
  const used = overlapping.reduce((s, r) => s + r.rooms, 0);
  if (used + rooms > h.rooms) throw new LocalError(`Kamar penuh pada tanggal itu (${used}/${h.rooms} kamar terpakai).`);

  const q = quote(h, input.checkIn, input.checkOut, rooms, cached.tariff, cached.seasons);
  const id = uuid();
  const isAgent = user.role === "AGENT";
  const local: LReservation = {
    id, code: "Menunggu kirim", qrToken: "", homestayId: h.id, guestName: input.guestName.trim(), guestPhone: input.guestPhone.replace(/[\s-]/g, ""),
    guestCount: input.guestCount, actualGuestCount: null, rooms, checkIn: a.toISOString(), checkOut: b.toISOString(), nights: q.nights,
    pricePerNight: q.pricePerNight, totalAmount: q.total, commission: q.commission, channel: isAgent || input.viaAgentId ? "AGENT" : "DIRECT",
    agentId: isAgent ? user.id : input.viaAgentId ?? null, createdById: user.id, assisted: isAgent, status: isAgent ? "PENDING_OTP" : "CONFIRMED",
    checkedInAt: null, checkedOutAt: null, cancelReason: null, conflict: null, source: isOnline() ? "ONLINE" : "OFFLINE_SYNC", version: 1,
    createdAt: new Date().toISOString(), pending: true,
  };
  await ldb.reservations.put(local);
  await enqueue("reservation.create", id, { ...input, rooms });
  return local;
}

/** UC-22: agen menerima pesanan wisatawan; hasilnya reservasi terbantu yang menunggu OTP pemilik. */
export async function acceptRequestLocal(user: LocalUser, q: LRequest) {
  const r = await createReservationLocal(user, {
    homestayId: q.homestayId, guestName: q.guestName, guestPhone: q.guestPhone, guestCount: q.guestCount, rooms: q.rooms,
    checkIn: isoDate(q.checkIn), checkOut: isoDate(q.checkOut), requestId: q.id,
  });
  await ldb.requests.delete(q.id);
  return r;
}

export async function rejectRequestLocal(id: string, reason: string) {
  await enqueue("booking.reject", id, { reason });
  await ldb.requests.delete(id);
}

async function mutate(id: string, type: string, payload: Record<string, unknown>, patch: Partial<LReservation>) {
  const r = await ldb.reservations.get(id);
  if (!r) throw new LocalError("Reservasi tidak ditemukan di HP.");
  await ldb.reservations.update(id, { ...patch, pending: true });
  await enqueue(type, id, payload, r.version);
}

export const cancelLocal = (id: string, reason: string) => mutate(id, "reservation.cancel", { reason }, { status: "CANCELLED", cancelReason: reason });
export const confirmOtpLocal = (id: string, code?: string) => mutate(id, "reservation.confirmOtp", { code }, { status: "CONFIRMED" });
export const checkInLocal = (id: string, actualGuestCount: number) =>
  mutate(id, "reservation.checkIn", { actualGuestCount }, { status: "CHECKED_IN", actualGuestCount, checkedInAt: new Date().toISOString() });
export const checkOutLocal = (id: string) => mutate(id, "reservation.checkOut", {}, { status: "CHECKED_OUT", checkedOutAt: new Date().toISOString() });
export async function updateLocal(id: string, patch: { guestName?: string; guestPhone?: string; guestCount?: number; checkIn?: string; checkOut?: string }) {
  const r = await ldb.reservations.get(id);
  if (!r) throw new LocalError("Reservasi tidak ditemukan di HP.");
  const h = await ldb.homestays.get(r.homestayId);
  if (h && patch.guestCount && patch.guestCount > h.capacity) throw new LocalError(`Melebihi kapasitas terdaftar: maksimal ${h.capacity} tamu.`);
  await mutate(id, "reservation.update", patch, patch as Partial<LReservation>);
}

/** Jalankan sinkronisasi otomatis: saat sinyal kembali, saat aplikasi dibuka, dan tiap 30 detik. */
export function startAutoSync(onDone?: (s: SyncSummary) => void) {
  const run = () => syncNow().then((s) => onDone?.(s));
  window.addEventListener("online", run);
  const t = setInterval(run, 30_000);
  const vis = () => document.visibilityState === "visible" && run();
  document.addEventListener("visibilitychange", vis);
  run();
  return () => { window.removeEventListener("online", run); clearInterval(t); document.removeEventListener("visibilitychange", vis); };
}

export async function logoutLocal() {
  await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
  const pending = await ldb.outbox.count();
  if (pending === 0) {
    await Promise.all([ldb.homestays.clear(), ldb.reservations.clear(), ldb.payouts.clear(), ldb.agentFees.clear(), ldb.requests.clear(), ldb.issues.clear()]);
    await ldb.meta.delete("cached");
  }
  await ldb.meta.delete("user");
}
