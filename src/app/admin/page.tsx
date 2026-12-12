import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { movIndicators, plannedVsActual } from "@/lib/mov";
import { AdminHead, Flash } from "./ui";
import Meter from "./Meter";
import { PlanActualChart } from "./Charts";
import { saveSettingsAction } from "./actions";
import { pct, rupiah } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const s = await requirePage(["ADMIN", "FINANCE", "INSPECTOR"]);
  const sp = await searchParams;
  const [{ indicators, guardrails, txCount }, chart, kecs, settings, pendingPay, offlineShare] = await Promise.all([
    movIndicators(),
    plannedVsActual(5),
    prisma.kecamatan.findMany({ orderBy: { code: "asc" } }),
    prisma.appSetting.findMany(),
    prisma.payout.count({ where: { status: { not: "PAID" } } }),
    prisma.reservation.groupBy({ by: ["source"], _count: true }),
  ]);
  const perKec = await Promise.all(kecs.map(async (k) => ({ k, m: await movIndicators(k.id) })));
  const met = indicators.filter((i) => i.ok).length;
  const set = Object.fromEntries(settings.map((x) => [x.key, x.value]));
  const offline = offlineShare.find((x) => x.source === "OFFLINE_SYNC")?._count ?? 0;
  const totalRes = offlineShare.reduce((a, x) => a + x._count, 0);

  return (
    <div>
      <Flash ok={sp.ok} error={sp.error} />
      <AdminHead title="Dashboard MOV" desc="Proyek berhasil bila empat angka ini tercapai enam bulan setelah aplikasi dipakai di tiga kecamatan. Fitur hanyalah alat; angka di bawah dihitung langsung dari transaksi.">
        <span className={`chip px-4 py-2 text-[13px] ${met === 4 ? "bg-moss text-forest" : "bg-sun-soft text-sun-2"}`}>{met} dari 4 target tercapai</span>
      </AdminHead>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {indicators.map((i) => (
          <article key={i.key} className="card p-5">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-[14px] font-semibold text-ink-2">{i.label}</h2>
              <span className={`chip ${i.ok ? "bg-moss text-forest" : "bg-sun-soft text-sun-2"}`}>{i.ok ? "Tercapai" : "Belum"}</span>
            </div>
            <p className="mt-2 text-[34px] font-extrabold leading-none tracking-tight text-ink">{i.display}</p>
            <p className="mt-1.5 text-[12.5px] text-ink-3">Awal {i.baseline} · target {i.target}</p>
            <Meter ind={i} />
            <p className="mt-2 text-[12.5px] text-ink-2">{i.note}</p>
          </article>
        ))}
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <article className="card p-5">
          <h2 className="font-bold text-ink">Rencana vs realisasi tamu</h2>
          <p className="text-[13px] text-ink-3">Estimasi kunjungan sederhana (F13): tamu yang dipesan dibanding tamu yang benar-benar check-in.</p>
          <div className="mt-4"><PlanActualChart data={chart} /></div>
        </article>
        <article className="card p-5">
          <h2 className="font-bold text-ink">Batas pengaman (guardrail)</h2>
          <p className="text-[13px] text-ink-3">Keberhasilan tidak boleh dicapai dengan merugikan pihak lain.</p>
          <div className="mt-3 space-y-5">
            {guardrails.map((g) => (
              <div key={g.key}>
                <div className="flex items-baseline justify-between">
                  <span className="text-[14px] font-semibold">{g.label}</span>
                  <span className={`text-[20px] font-extrabold ${g.ok ? "text-forest" : "text-sun-2"}`}>{g.display}</span>
                </div>
                <p className="text-[12.5px] text-ink-3">Target {g.target}. {g.note}</p>
                <Meter ind={g} />
              </div>
            ))}
          </div>
          {s.role === "ADMIN" && (
            <details className="mt-4 rounded-2xl bg-mist p-3 text-[13px]">
              <summary className="cursor-pointer font-semibold text-forest">Ubah parameter guardrail</summary>
              <form action={saveSettingsAction} className="mt-3 grid grid-cols-2 gap-2">
                <label>Biaya operasi sistem/bln<input name="monthlyOperatingCost" defaultValue={set.monthlyOperatingCost} className="field mt-1 py-2" /></label>
                <label>Biaya manual/transaksi<input name="manualCostPerTx" defaultValue={set.manualCostPerTx} className="field mt-1 py-2" /></label>
                <label>Baseline pendapatan agen 30 hr<input name="agentIncomeBaseline30d" defaultValue={set.agentIncomeBaseline30d} className="field mt-1 py-2" /></label>
                <label>Bagi hasil komisi agen (%)<input name="agentCommissionSharePct" defaultValue={set.agentCommissionSharePct} className="field mt-1 py-2" /></label>
                <button className="btn-primary btn-sm col-span-2">Simpan parameter</button>
              </form>
            </details>
          )}
        </article>
      </section>

      <section className="mt-4 card overflow-x-auto">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-5">
          <h2 className="font-bold text-ink">Per kecamatan pilot</h2>
          <p className="text-[12.5px] text-ink-3">{txCount} transaksi 30 hari terakhir · {pct(totalRes ? offline / totalRes : 0)} dicatat tanpa sinyal lalu tersinkron · {pendingPay} pembayaran belum cair</p>
        </div>
        <table className="tbl mt-3">
          <thead><tr><th>Kecamatan</th><th>Selisih catatan</th><th>Waktu bayar</th><th>Melebihi kapasitas</th><th>Pemakaian</th><th>Biaya/transaksi</th></tr></thead>
          <tbody>
            {perKec.map(({ k, m }) => (
              <tr key={k.id}>
                <td><span className="font-semibold">{k.code} · {k.name}</span><span className="block text-[12px] text-ink-3">{k.province}</span></td>
                {m.indicators.map((i) => <td key={i.key} className={i.ok ? "text-forest font-semibold" : "text-sun-2 font-semibold"}>{i.display}</td>)}
                <td className={m.guardrails[0].ok ? "text-forest font-semibold" : "text-sun-2 font-semibold"}>{m.guardrails[0].display}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <p className="mt-4 text-[12.5px] text-ink-3">
        Sumber data: log transaksi, persetujuan pembayaran, mutasi bank yang diimpor, dan inspeksi lapangan. Lihat <Link href="/admin/rekonsiliasi" className="underline">rekonsiliasi</Link> dan <Link href="/admin/inspeksi" className="underline">inspeksi</Link> untuk rinciannya. Biaya manual per transaksi {rupiah(Number(set.manualCostPerTx ?? 0))}.
      </p>
    </div>
  );
}
