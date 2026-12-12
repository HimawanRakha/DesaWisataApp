"use client";
// F03 — basis data lokal di HP (IndexedDB via Dexie). Data tetap ada walau aplikasi ditutup / tanpa sinyal.
import Dexie, { type Table } from "dexie";
import type { TariffCfg, SeasonRow } from "../tariff";

export type LocalUser = { id: string; name: string; role: "OWNER" | "AGENT"; email: string; phone?: string; kecamatanId: string | null };

export type LHomestay = {
  id: string; code: string; name: string; ownerId: string; kecamatanId: string; village: string; address: string;
  rooms: number; capacity: number; roomClass: string; facilities: string[]; photoUrl: string | null; lat: number; lng: number;
  capacityVerified: boolean; owner: { name: string; phone: string }; kecamatan: { name: string; code: string };
};

export type LPayout = {
  id: string; reservationId: string; homestayId: string; amount: number; vaNumber: string; status: string;
  checkoutAt: string; approved1At: string | null; approved2At: string | null; paidAt: string | null; bankRef: string | null;
  reservation?: { code: string; guestName: string; checkIn: string; checkOut: string };
};

export type LReservation = {
  id: string; code: string; qrToken: string; homestayId: string; guestName: string; guestPhone: string;
  guestCount: number; actualGuestCount: number | null; rooms: number; checkIn: string; checkOut: string; nights: number;
  pricePerNight: number; totalAmount: number; commission: number; channel: string; agentId: string | null;
  createdById: string; assisted: boolean; status: string; checkedInAt: string | null; checkedOutAt: string | null;
  cancelReason: string | null; conflict: string | null; source: string; version: number; createdAt: string;
  payout?: LPayout | null;
  /** true = masih di HP, belum terkirim ke server (centang satu) */
  pending: boolean;
};

export type LAgentFee = { id: string; amount: number; kind: string; createdAt: string; reservation: { code: string; guestName: string } };

/** Pesanan wisatawan dari portal yang menunggu jawaban agen. */
export type LRequest = {
  id: string; code: string; homestayId: string; guestName: string; guestPhone: string; guestCount: number; rooms: number;
  checkIn: string; checkOut: string; estimatedTotal: number; note: string | null; status: string; createdAt: string;
};

export type OutboxOp = {
  opId: string;
  type: string;
  entityId: string;
  payload: Record<string, unknown>;
  baseVersion?: number;
  offline: boolean;
  at: string;
  attempts: number;
  lastError?: string;
};

export type Issue = { id?: number; opId: string; entityId: string; type: string; message: string; at: string; seen: boolean };
export type Meta = { key: string; value: unknown };

class DWDatabase extends Dexie {
  meta!: Table<Meta, string>;
  homestays!: Table<LHomestay, string>;
  reservations!: Table<LReservation, string>;
  payouts!: Table<LPayout, string>;
  agentFees!: Table<LAgentFee, string>;
  outbox!: Table<OutboxOp, string>;
  issues!: Table<Issue, number>;
  requests!: Table<LRequest, string>;
  constructor() {
    super("desawisata");
    this.version(1).stores({
      meta: "key",
      homestays: "id, kecamatanId",
      reservations: "id, homestayId, status, checkIn, pending",
      payouts: "id, reservationId, status",
      agentFees: "id, createdAt",
      outbox: "opId, at",
      issues: "++id, seen",
    });
    this.version(2).stores({ requests: "id, createdAt" });
  }
}

export const ldb = new DWDatabase();

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await ldb.meta.get(key))?.value as T | undefined;
}
export const setMeta = (key: string, value: unknown) => ldb.meta.put({ key, value });

export type Cached = { tariff: TariffCfg; seasons: SeasonRow[]; agents: { id: string; name: string }[]; kecamatan: { name: string; dailyGuestCapacity: number } | null };

export function uuid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export async function deviceId() {
  let id = await getMeta<string>("deviceId");
  if (!id) { id = "dev-" + uuid().slice(0, 8); await setMeta("deviceId", id); }
  return id;
}
