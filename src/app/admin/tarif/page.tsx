import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { FACILITIES, ROOM_CLASSES, SEASON_LABEL } from "@/lib/constants";
import { nightlyRate, parseTariff } from "@/lib/tariff";
import { rupiah, tanggal } from "@/lib/format";
import { AdminHead, Flash } from "../ui";
import { saveTariffAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const s = await requirePage(["ADMIN", "FINANCE"]);
  const sp = await searchParams;
  const [versions, seasons, homestays] = await Promise.all([
    prisma.tariffConfig.findMany({ orderBy: { version: "desc" } }),
    prisma.season.findMany({ orderBy: { startDate: "asc" } }),
    prisma.homestay.findMany({ where: { status: "ACTIVE" }, include: { kecamatan: true }, orderBy: { name: "asc" } }),
  ]);
  const active = versions.find((v) => v.active)!;
  const cfg = parseTariff(active);
  return (
    <div>
      <Flash ok={sp.ok} error={sp.error} />
      <AdminHead title="Formula tarif" desc="Tarif tidak ditetapkan per orang, tetapi oleh formula terbuka yang disahkan forum pengelola homestay (F07, piagam data). Tarif per malam = harga dasar kelas × faktor musim + tambahan fasilitas, dibulatkan ke Rp1.000." />

      <section className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <form action={saveTariffAction} className="card space-y-5 p-5">
          <div className="flex items-baseline justify-between"><h2 className="font-bold">Versi aktif: v{cfg.version}</h2><span className="text-[12.5px] text-ink-3">{active.approvedBy}</span></div>
          <fieldset disabled={s.role !== "ADMIN"} className="space-y-5">
            <div>
              <p className="label">Harga dasar per kamar per malam</p>
              <div className="grid grid-cols-3 gap-2">{Object.entries(ROOM_CLASSES).map(([k, v]) => <label key={k} className="text-[13px]">{v}<input name={`b_${k}`} type="number" step={1000} defaultValue={cfg.basePrices[k]} className="field mt-1 py-2" /></label>)}</div>
            </div>
            <div>
              <p className="label">Faktor musim</p>
              <div className="grid grid-cols-3 gap-2">{Object.entries(SEASON_LABEL).map(([k, v]) => <label key={k} className="text-[13px]">{v}<input name={`s_${k}`} type="number" step={0.05} defaultValue={cfg.seasonFactors[k]} className="field mt-1 py-2" /></label>)}</div>
            </div>
            <div>
              <p className="label">Tambahan fasilitas per malam</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{Object.entries(FACILITIES).map(([k, v]) => <label key={k} className="text-[13px]">{v}<input name={`a_${k}`} type="number" step={1000} defaultValue={cfg.facilityAddons[k] ?? 0} className="field mt-1 py-2" /></label>)}</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[13px]">Komisi koperasi (%)<input name="commissionPct" type="number" step={0.5} defaultValue={cfg.commissionPct} className="field mt-1 py-2" /></label>
              <label className="text-[13px]">Biaya pendampingan agen<input name="assistedFee" type="number" step={500} defaultValue={cfg.assistedFee} className="field mt-1 py-2" /></label>
            </div>
            <label className="block text-[13px]">Dasar pengesahan (wajib)<input name="approvedBy" placeholder="cth. Notulen forum pengelola homestay, 12 Des 2026" className="field mt-1 py-2" /></label>
            <label className="block text-[13px]">Catatan<input name="note" className="field mt-1 py-2" /></label>
            {s.role === "ADMIN" ? <button className="btn-primary">Sahkan sebagai versi v{cfg.version + 1}</button> : <p className="text-[13px] text-ink-3">Hanya pengurus yang dapat mengesahkan formula baru.</p>}
          </fieldset>
        </form>

        <div className="space-y-4">
          <section className="card overflow-x-auto">
            <h2 className="px-5 pt-5 font-bold">Tarif hasil formula per homestay</h2>
            <table className="tbl mt-3">
              <thead><tr><th>Homestay</th><th>Kelas</th><th>Sepi</th><th>Normal</th><th>Ramai</th></tr></thead>
              <tbody>{homestays.map((h) => { const f = JSON.parse(h.facilities) as string[]; return (
                <tr key={h.id}><td>{h.name}<span className="block text-[12px] text-ink-3">{h.kecamatan.name}</span></td><td>{ROOM_CLASSES[h.roomClass as keyof typeof ROOM_CLASSES]}</td>
                  {["LOW", "NORMAL", "HIGH"].map((k) => <td key={k}>{rupiah(nightlyRate(h.roomClass, f, k, cfg))}</td>)}</tr>); })}</tbody>
            </table>
          </section>
          <section className="card p-5">
            <h2 className="font-bold">Kalender musim</h2>
            <ul className="mt-2 divide-y divide-line text-[13.5px]">{seasons.map((x) => <li key={x.id} className="flex justify-between py-2"><span>{x.name}</span><span className="text-ink-2">{tanggal(x.startDate)} – {tanggal(x.endDate)} · {SEASON_LABEL[x.kind as keyof typeof SEASON_LABEL]}</span></li>)}</ul>
          </section>
          <section className="card p-5">
            <h2 className="font-bold">Riwayat versi</h2>
            <ul className="mt-2 divide-y divide-line text-[13.5px]">{versions.map((v) => <li key={v.id} className="py-2"><span className="font-semibold">v{v.version}</span> {v.active && <span className="chip bg-moss text-forest">aktif</span>} <span className="text-ink-3">· {tanggal(v.createdAt)} · {v.approvedBy}</span>{v.note && <span className="block text-[12.5px] text-ink-3">{v.note}</span>}</li>)}</ul>
          </section>
        </div>
      </section>
    </div>
  );
}
