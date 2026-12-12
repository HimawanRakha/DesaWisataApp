// F06 — persetujuan pembayaran 2 tingkat (SOP SLA 3 hari) dan rekonsiliasi mutasi bank harian.
import { prisma } from "./db";
import { audit, notify } from "./audit";
import { HttpError, type Session } from "./auth";
import { rupiah } from "./format";

export async function approvePayout(actor: Session, id: string) {
  const p = await prisma.payout.findUnique({ where: { id } });
  if (!p) throw new HttpError(404, "Pembayaran tidak ditemukan.");
  if (p.status === "PENDING") {
    await prisma.payout.update({ where: { id }, data: { status: "APPROVED_1", approved1At: new Date(), approved1By: actor.name } });
  } else if (p.status === "APPROVED_1") {
    if (actor.financeLevel < 2 && actor.role !== "ADMIN") throw new HttpError(403, "Persetujuan tingkat 2 hanya oleh kepala keuangan.");
    if (p.approved1By === actor.name) throw new HttpError(409, "Pemisahan tugas: penyetuju tingkat 2 harus orang berbeda.");
    await prisma.payout.update({ where: { id }, data: { status: "APPROVED_2", approved2At: new Date(), approved2By: actor.name } });
  } else {
    throw new HttpError(409, "Pembayaran ini sudah disetujui.");
  }
  await audit({ actorId: actor.uid, action: `payout.approve_${p.status === "PENDING" ? 1 : 2}`, entity: "Payout", entityId: id });
}

export async function markPaid(actor: Session, ids: string[]) {
  const rows = await prisma.payout.findMany({
    where: { id: { in: ids }, status: "APPROVED_2" },
    include: { homestay: { include: { owner: true } }, reservation: true },
  });
  const now = new Date();
  for (const p of rows) {
    const bankRef = `TRF${now.getTime().toString().slice(-8)}${p.id.slice(-3).toUpperCase()}`;
    await prisma.payout.update({ where: { id: p.id }, data: { status: "PAID", paidAt: now, bankRef } });
    await notify({ to: p.homestay.owner.phone, message: `DesaWisata: pembayaran ${rupiah(p.amount)} untuk tamu ${p.reservation.guestName} (${p.reservation.code}) sudah ditransfer. Ref ${bankRef}.`, refType: "Payout", refId: p.id });
    await audit({ actorId: actor.uid, action: "payout.paid", entity: "Payout", entityId: p.id, data: { bankRef, amount: p.amount } });
  }
  return rows.length;
}

/** Format CSV mutasi bank: tanggal,referensi,nominal,keterangan  (referensi = nomor VA). */
export async function importBankCsv(actor: Session, csv: string) {
  const batch = `B${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Date.now().toString().slice(-4)}`;
  const lines = csv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length && /tanggal|date/i.test(lines[0])) lines.shift();
  let matched = 0, mismatch = 0, unmatched = 0;
  for (const line of lines) {
    const [date, reference, amountRaw, ...desc] = line.split(/[;,]/).map((s) => s.trim());
    const amount = Number((amountRaw || "").replace(/[^\d-]/g, ""));
    if (!reference || !Number.isFinite(amount)) continue;
    const payout = await prisma.payout.findFirst({ where: { OR: [{ vaNumber: reference }, { bankRef: reference }] } });
    let status = "UNMATCHED";
    if (payout) {
      status = payout.amount === amount ? "MATCHED" : "AMOUNT_MISMATCH";
      if (status === "MATCHED") await prisma.payout.update({ where: { id: payout.id }, data: { reconciled: true } });
    }
    if (status === "MATCHED") matched++;
    else if (status === "AMOUNT_MISMATCH") mismatch++;
    else unmatched++;
    await prisma.bankMutation.create({
      data: { batch, date: new Date(date || Date.now()), reference, amount, description: desc.join(" ") || "-", payoutId: payout?.id ?? null, status },
    });
  }
  await audit({ actorId: actor.uid, action: "bank.import", entity: "BankMutation", entityId: batch, data: { matched, mismatch, unmatched } });
  return { batch, matched, mismatch, unmatched };
}
