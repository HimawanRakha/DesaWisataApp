// F11 / F13 — indikator MOV dihitung langsung dari data transaksi (measurement matrix Soal 1.c).
import { prisma } from "./db";
import { workdaysBetween } from "./format";

export type Indicator = {
  key: string;
  label: string;
  baseline: string;
  target: string;
  value: number; // nilai mentah
  display: string;
  ok: boolean;
  note: string;
};

export async function movIndicators(kecamatanId?: string) {
  const hsWhere = { status: "ACTIVE", ...(kecamatanId ? { kecamatanId } : {}) };
  const now = new Date();
  const d30 = new Date(now.getTime() - 30 * 86_400_000);
  const d90 = new Date(now.getTime() - 90 * 86_400_000);

  const homestays = await prisma.homestay.findMany({
    where: hsWhere,
    select: {
      id: true, capacity: true,
      reservations: { where: { createdAt: { gte: d30 } }, select: { id: true }, take: 1 },
      inspections: { orderBy: { date: "desc" }, take: 1, select: { compliant: true } },
    },
  });
  const hsIds = homestays.map((h) => h.id);
  const total = homestays.length || 1;

  // 1) Selisih catatan: transaksi tidak cocok sistem vs mutasi bank.
  const paid = await prisma.payout.findMany({ where: { homestayId: { in: hsIds }, status: "PAID" }, select: { reconciled: true, mutations: { select: { status: true } } } });
  const unmatchedMut = kecamatanId ? 0 : await prisma.bankMutation.count({ where: { status: "UNMATCHED" } });
  const bad = paid.filter((p) => !p.reconciled || p.mutations.some((m) => m.status === "AMOUNT_MISMATCH")).length + unmatchedMut;
  const reconBase = paid.length + unmatchedMut;
  const mismatch = reconBase ? bad / reconBase : 0;

  // 2) Waktu pembayaran: rata-rata hari kerja check-out → transfer (30 hari terakhir).
  const paidRecent = await prisma.payout.findMany({ where: { homestayId: { in: hsIds }, status: "PAID", paidAt: { gte: d30 } }, select: { checkoutAt: true, paidAt: true } });
  const payDays = paidRecent.length
    ? paidRecent.reduce((s, p) => s + workdaysBetween(p.checkoutAt, p.paidAt!), 0) / paidRecent.length
    : 0;

  // 3) Ketidakpatuhan kapasitas: inspeksi terakhir tidak patuh ATAU tamu aktual > kapasitas (90 hari).
  const over = await prisma.reservation.findMany({
    where: { homestayId: { in: hsIds }, checkedInAt: { gte: d90 }, actualGuestCount: { not: null } },
    select: { homestayId: true, actualGuestCount: true, homestay: { select: { capacity: true } } },
  });
  const violators = new Set<string>();
  over.forEach((r) => { if ((r.actualGuestCount ?? 0) > r.homestay.capacity) violators.add(r.homestayId); });
  homestays.forEach((h) => { if (h.inspections[0] && !h.inspections[0].compliant) violators.add(h.id); });
  const nonCompliance = violators.size / total;

  // 4) Penggunaan: homestay dengan ≥1 transaksi tercatat 30 hari terakhir.
  const usage = homestays.filter((h) => h.reservations.length > 0).length / total;

  // Guardrail biaya per transaksi & pendapatan agen.
  const settings = Object.fromEntries((await prisma.appSetting.findMany()).map((s) => [s.key, Number(s.value)]));
  const txCount = await prisma.reservation.count({ where: { homestayId: { in: hsIds }, createdAt: { gte: d30 } } });
  const fees30 = await prisma.agentFee.aggregate({ where: { createdAt: { gte: d30 }, kind: "ASSIST_FEE" }, _sum: { amount: true } });
  const opsCost = (settings.monthlyOperatingCost ?? 9_000_000) * (kecamatanId ? 1 / 3 : 1) + (fees30._sum.amount ?? 0);
  const costPerTx = txCount ? opsCost / txCount : 0;
  const costRatio = costPerTx / (settings.manualCostPerTx ?? 60_000);
  const agentIncome = await prisma.agentFee.aggregate({ where: { createdAt: { gte: d30 } }, _sum: { amount: true } });
  const agentRatio = (agentIncome._sum.amount ?? 0) / (settings.agentIncomeBaseline30d ?? 1);

  const fmt = (n: number) => `${(n * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
  const indicators: Indicator[] = [
    { key: "mismatch", label: "Selisih catatan", baseline: "17%", target: "≤5%", value: mismatch, display: fmt(mismatch), ok: mismatch <= 0.05, note: `${bad} dari ${reconBase} transaksi tidak cocok dengan mutasi bank` },
    { key: "payment", label: "Waktu pembayaran", baseline: "14 hari", target: "≤5 hari kerja", value: payDays, display: `${payDays.toLocaleString("id-ID", { maximumFractionDigits: 1 })} hari`, ok: paidRecent.length > 0 && payDays <= 5, note: `Rata-rata ${paidRecent.length} transfer, 30 hari terakhir` },
    { key: "capacity", label: "Melebihi kapasitas", baseline: "20%", target: "≤10%", value: nonCompliance, display: fmt(nonCompliance), ok: nonCompliance <= 0.1, note: `${violators.size} dari ${homestays.length} homestay melanggar (inspeksi/okupansi)` },
    { key: "usage", label: "Pemakaian aplikasi", baseline: "0%", target: "≥70%", value: usage, display: fmt(usage), ok: usage >= 0.7, note: `${homestays.filter((h) => h.reservations.length).length} dari ${homestays.length} homestay bertransaksi 30 hari terakhir` },
  ];
  const guardrails: Indicator[] = [
    { key: "cost", label: "Biaya per transaksi", baseline: "100%", target: "≤100%", value: costRatio, display: fmt(costRatio), ok: costRatio <= 1, note: `Rp${Math.round(costPerTx).toLocaleString("id-ID")} per transaksi vs manual Rp${(settings.manualCostPerTx ?? 60000).toLocaleString("id-ID")}` },
    { key: "agent", label: "Pendapatan agen", baseline: "100%", target: "≥90%", value: agentRatio, display: fmt(agentRatio), ok: agentRatio >= 0.9, note: "Komisi + biaya pendampingan 30 hari vs rata-rata sebelum proyek" },
  ];
  return { indicators, guardrails, txCount };
}

/** F13 — rencana (reservasi) vs realisasi (check-in aktual) tamu per bulan. */
export async function plannedVsActual(months = 6) {
  const start = new Date(); start.setDate(1); start.setHours(0, 0, 0, 0);
  start.setMonth(start.getMonth() - (months - 1));
  const rows = await prisma.reservation.findMany({
    where: { checkIn: { gte: start }, status: { not: "CANCELLED" } },
    select: { checkIn: true, guestCount: true, actualGuestCount: true, status: true },
  });
  const out: { month: string; rencana: number; realisasi: number }[] = [];
  for (let i = 0; i < months + 1; i++) {
    const m = new Date(start); m.setMonth(start.getMonth() + i);
    const key = m.toLocaleDateString("id-ID", { month: "short", year: "2-digit" });
    const inMonth = rows.filter((r) => r.checkIn.getMonth() === m.getMonth() && r.checkIn.getFullYear() === m.getFullYear());
    out.push({
      month: key,
      rencana: inMonth.reduce((s, r) => s + r.guestCount, 0),
      realisasi: inMonth.filter((r) => r.status === "CHECKED_IN" || r.status === "CHECKED_OUT").reduce((s, r) => s + (r.actualGuestCount ?? r.guestCount), 0),
    });
  }
  return out;
}
