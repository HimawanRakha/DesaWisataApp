// F03 / N02 — engine sinkronisasi idempoten (ADR-01).
import { prisma } from "./db";
import { HttpError, type Session } from "./auth";
import { rejectBooking } from "./bookings";
import { startOfDay } from "./format";
import {
  activeTariff, cancelReservation, checkIn, checkOut, confirmOtp, createReservation, updateReservation,
  type CreateInput, type UpdateInput,
} from "./reservations";

export type SyncOpIn = {
  opId: string;
  type: "reservation.create" | "reservation.update" | "reservation.cancel" | "reservation.confirmOtp" | "reservation.checkIn" | "reservation.checkOut" | "booking.reject";
  entityId: string;
  payload: Record<string, unknown>;
  baseVersion?: number;
  offline?: boolean;
  at?: string;
};

export type SyncResult = { opId: string; ok: boolean; status: "applied" | "duplicate" | "rejected"; message?: string; warnings?: string[] };

async function applyOp(actor: Session, deviceId: string, op: SyncOpIn) {
  const ctx = { deviceId, source: op.offline ? ("OFFLINE_SYNC" as const) : ("ONLINE" as const) };
  return prisma.$transaction(async (tx) => {
    const p = op.payload as Record<string, never>;
    switch (op.type) {
      case "reservation.create":
        return createReservation(tx, actor, { ...(op.payload as unknown as CreateInput), id: op.entityId }, ctx);
      case "reservation.update":
        return updateReservation(tx, actor, op.entityId, op.payload as UpdateInput, op.baseVersion, ctx);
      case "reservation.cancel":
        return cancelReservation(tx, actor, op.entityId, p.reason, ctx);
      case "reservation.confirmOtp":
        return confirmOtp(tx, actor, op.entityId, p.code, ctx);
      case "reservation.checkIn":
        return checkIn(tx, actor, op.entityId, p.actualGuestCount, ctx);
      case "reservation.checkOut":
        return checkOut(tx, actor, op.entityId, ctx);
      case "booking.reject":
        return rejectBooking(tx, actor, op.entityId, p.reason, ctx);
      default:
        throw new HttpError(400, `Jenis operasi tidak dikenal: ${op.type}`);
    }
  });
}

export async function processOps(actor: Session, deviceId: string, ops: SyncOpIn[]): Promise<SyncResult[]> {
  const results: SyncResult[] = [];
  // Urutkan sesuai waktu kejadian di perangkat agar create selalu sebelum update/check-in.
  const sorted = [...ops].sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""));
  for (const op of sorted) {
    const seen = await prisma.syncOp.findUnique({ where: { opId: op.opId } });
    if (seen) {
      results.push({ ...(JSON.parse(seen.result) as SyncResult), status: "duplicate" });
      continue;
    }
    let res: SyncResult;
    try {
      const out = await applyOp(actor, deviceId, op);
      res = { opId: op.opId, ok: true, status: "applied", warnings: out.warnings };
    } catch (e) {
      const message = e instanceof Error ? e.message : "Gagal diproses";
      // Error validasi/konflik bersifat final → dicatat agar tidak diulang terus; error server (500) boleh diulang.
      if (!(e instanceof HttpError) || e.status >= 500) {
        results.push({ opId: op.opId, ok: false, status: "rejected", message: "Server sibuk, akan dicoba lagi." });
        continue;
      }
      res = { opId: op.opId, ok: false, status: "rejected", message };
    }
    await prisma.syncOp.create({ data: { opId: op.opId, deviceId, type: op.type, result: JSON.stringify(res) } });
    results.push(res);
  }
  return results;
}

/** Data yang disalin ke perangkat (cakupan sesuai peran: minimisasi data, UU PDP). */
export async function bootstrap(actor: Session) {
  const homestayWhere =
    actor.role === "OWNER" ? { ownerId: actor.uid } : actor.role === "AGENT" ? { kecamatanId: actor.kecamatanId ?? "-" } : {};
  const since = new Date(Date.now() - 120 * 86_400_000);
  const [homestays, reservations, payouts, agentFees, agents, tariff, kecamatan, requests] = await Promise.all([
    prisma.homestay.findMany({
      where: { ...homestayWhere, status: "ACTIVE" },
      include: { owner: { select: { name: true, phone: true } }, kecamatan: { select: { name: true, code: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.reservation.findMany({
      where: { homestay: homestayWhere, OR: [{ checkOut: { gte: since } }, { status: { in: ["CONFIRMED", "CHECKED_IN", "PENDING_OTP"] } }] },
      include: { payout: true },
      orderBy: { checkIn: "asc" },
    }),
    prisma.payout.findMany({
      where: { homestay: homestayWhere },
      include: { reservation: { select: { code: true, guestName: true, checkIn: true, checkOut: true } } },
      orderBy: { checkoutAt: "desc" },
      take: 100,
    }),
    actor.role === "AGENT"
      ? prisma.agentFee.findMany({ where: { agentId: actor.uid }, include: { reservation: { select: { code: true, guestName: true } } }, orderBy: { createdAt: "desc" } })
      : Promise.resolve([]),
    actor.role === "OWNER"
      ? prisma.user.findMany({ where: { role: "AGENT", active: true, kecamatanId: actor.kecamatanId }, select: { id: true, name: true } })
      : Promise.resolve([]),
    activeTariff(),
    actor.kecamatanId ? prisma.kecamatan.findUnique({ where: { id: actor.kecamatanId } }) : Promise.resolve(null),
    actor.role === "AGENT"
      ? prisma.bookingRequest.findMany({ where: { agentId: actor.uid, status: "NEW", checkIn: { gte: startOfDay(new Date()) } }, omit: { token: true }, orderBy: { createdAt: "asc" } })
      : Promise.resolve([]),
  ]);
  return {
    serverTime: new Date().toISOString(),
    homestays: homestays.map((h) => ({ ...h, facilities: JSON.parse(h.facilities) as string[] })),
    reservations: reservations.map((r) => ({ ...r, pending: false })),
    payouts,
    agentFees,
    agents,
    tariff: tariff.cfg,
    seasons: tariff.seasons,
    kecamatan,
    requests,
  };
}
export type Bootstrap = Awaited<ReturnType<typeof bootstrap>>;
