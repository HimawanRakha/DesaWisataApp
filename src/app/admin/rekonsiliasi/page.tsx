import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Badge } from "@/components/ui";
import { rupiah, tanggal } from "@/lib/format";
import { AdminHead, Flash } from "../ui";
import { importBankAction } from "../actions";

export const dynamic = "force-dynamic";

const ST: Record<string, { l: string; t: string }> = { MATCHED: { l: "Cocok", t: "green" }, AMOUNT_MISMATCH: { l: "Selisih nominal", t: "amber" }, UNMATCHED: { l: "Tidak dikenal", t: "red" } };

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; st?: string }> }) {
  await requirePage(["ADMIN", "FINANCE"]);
  const sp = await searchParams;
  const [muts, counts, unrec] = await Promise.all([
    prisma.bankMutation.findMany({ where: sp.st ? { status: sp.st } : {}, include: { payout: { include: { reservation: true, homestay: true } } }, orderBy: [{ createdAt: "desc" }, { date: "desc" }], take: 100 }),
    prisma.bankMutation.groupBy({ by: ["status"], _count: true }),
    prisma.payout.count({ where: { status: "PAID", reconciled: false } }),
  ]);
  const c = (k: string) => counts.find((x) => x.status === k)?._count ?? 0;
  return (
    <div>
      <Flash ok={sp.ok} error={sp.error} />
      <AdminHead title="Rekonsiliasi bank" desc="Bank dicocokkan sekali sehari: impor file mutasi (CSV), sistem mencocokkan nomor virtual account dan nominal secara otomatis. Selisih yang tersisa menjadi angka selisih catatan di dashboard MOV." />
      <section className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <form action={importBankAction} className="card space-y-3 p-5">
          <h2 className="font-bold">Impor mutasi harian</h2>
          <p className="text-[13px] text-ink-2">Format: <code className="rounded bg-mist px-1">tanggal,referensi,nominal,keterangan</code>. Referensi berisi nomor VA pembayaran.</p>
          <input type="file" name="file" accept=".csv,text/csv" className="block w-full text-[13px] file:mr-3 file:rounded-full file:border-0 file:bg-moss file:px-4 file:py-2 file:font-semibold file:text-forest" />
          <p className="text-[12.5px] text-ink-3">atau tempel isi CSV:</p>
          <textarea name="csv" rows={4} className="field font-mono text-[12px]" placeholder="2027-05-20,880800010000123,840000,TRF ..." />
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary btn-sm">Impor & cocokkan</button>
            <a href="/api/bank-sample" className="btn-ghost btn-sm">Unduh contoh file bank ({unrec} transfer belum dicocokkan)</a>
          </div>
        </form>
        <div className="grid grid-cols-3 gap-3 self-start">
          {Object.entries(ST).map(([k, v]) => (
            <a key={k} href={`?st=${k}`} className={`card p-4 ${sp.st === k ? "ring-2 ring-forest" : ""}`}>
              <p className="text-[28px] font-extrabold text-forest">{c(k)}</p><p className="text-[13px] text-ink-2">{v.l}</p>
            </a>
          ))}
          <a href="?" className="col-span-3 text-[13px] text-forest-3 underline">Tampilkan semua</a>
        </div>
      </section>
      <div className="card mt-5 overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>Batch</th><th>Tanggal</th><th>Referensi</th><th>Nominal bank</th><th>Nominal sistem</th><th>Reservasi</th><th>Hasil</th></tr></thead>
          <tbody>
            {muts.map((m) => (
              <tr key={m.id}>
                <td className="font-mono text-[12px]">{m.batch}</td>
                <td>{tanggal(m.date)}</td>
                <td className="font-mono text-[12px]">{m.reference}</td>
                <td>{rupiah(m.amount)}</td>
                <td>{m.payout ? rupiah(m.payout.amount) : "—"}</td>
                <td>{m.payout ? <>{m.payout.reservation.code}<span className="block text-[12px] text-ink-3">{m.payout.homestay.name}</span></> : <span className="text-ink-3">{m.description}</span>}</td>
                <td><Badge tone={ST[m.status].t}>{ST[m.status].l}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
