import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "./db";

type Tx = PrismaClient | Prisma.TransactionClient;

/** N06 — log audit append-only (tidak pernah di-update/delete oleh aplikasi). */
export function audit(
  a: { actorId?: string | null; action: string; entity: string; entityId: string; data?: unknown; deviceId?: string | null; source?: string },
  tx: Tx = prisma,
) {
  return tx.auditLog.create({
    data: {
      actorId: a.actorId ?? null,
      action: a.action,
      entity: a.entity,
      entityId: a.entityId,
      data: a.data === undefined ? null : JSON.stringify(a.data),
      deviceId: a.deviceId ?? null,
      source: a.source ?? "ONLINE",
    },
  });
}

/** F10 — kanal SMS/WA (simulasi gateway: pesan masuk ke kotak keluar). */
export function notify(
  n: { channel?: "SMS" | "WA"; to: string; message: string; refType?: string; refId?: string },
  tx: Tx = prisma,
) {
  return tx.notification.create({
    data: { channel: n.channel ?? "SMS", to: n.to, message: n.message, refType: n.refType, refId: n.refId },
  });
}
