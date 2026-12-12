import { prisma } from "@/lib/db";
import { apiError, requireApi } from "@/lib/auth";

/** Simulasi file mutasi bank harian (untuk demo rekonsiliasi): transfer yang sudah dibayar tetapi belum dicocokkan. */
export async function GET() {
  try {
    await requireApi(["FINANCE", "ADMIN"]);
    const rows = await prisma.payout.findMany({ where: { status: "PAID", reconciled: false }, include: { reservation: true }, take: 50 });
    const lines = ["tanggal,referensi,nominal,keterangan"];
    rows.forEach((p, i) => {
      const amt = i === 1 ? p.amount - 25000 : p.amount; // satu baris sengaja selisih nominal
      lines.push(`${(p.paidAt ?? new Date()).toISOString().slice(0, 10)},${p.vaNumber},${amt},TRF KOPERASI DESAWISATA ${p.reservation.code}`);
    });
    lines.push(`${new Date().toISOString().slice(0, 10)},8808000000000,150000,SETORAN TIDAK DIKENAL`);
    return new Response(lines.join("\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="mutasi-bank-${new Date().toISOString().slice(0, 10)}.csv"` } });
  } catch (e) {
    return apiError(e);
  }
}
