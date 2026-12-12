import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PayoutBadge } from "@/components/ui";
import { rupiah, tanggal, tanggalJam, workdaysBetween } from "@/lib/format";
import { AdminHead, Flash } from "../ui";
import { approvePayoutAction, markPaidAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const s = await requirePage(["ADMIN", "FINANCE"]);
  const sp = await searchParams;
  const open = await prisma.payout.findMany({
    where: { status: { not: "PAID" } },
    include: { homestay: { include: { owner: true } }, reservation: true },
    orderBy: { checkoutAt: "asc" },
  });
  const paid = await prisma.payout.findMany({ where: { status: "PAID" }, include: { homestay: true, reservation: true }, orderBy: { paidAt: "desc" }, take: 15 });
  const now = new Date();
  const ready = open.filter((p) => p.status === "APPROVED_2");
  const canL2 = s.role === "ADMIN" || s.financeLevel >= 2;

  return (
    <div>
      <Flash ok={sp.ok} error={sp.error} />
      <AdminHead title="Pembayaran ke pemilik" desc="SOP baru: maksimal 2 tingkat persetujuan dengan SLA 3 hari kerja, transfer paling lambat 5 hari kerja setelah check-out. Penyetuju tingkat 1 dan 2 harus orang berbeda." />
      <section className="mb-4 grid gap-3 sm:grid-cols-4">
        {[
          { l: "Menunggu tingkat 1", n: open.filter((p) => p.status === "PENDING").length },
          { l: "Menunggu tingkat 2", n: open.filter((p) => p.status === "APPROVED_1").length },
          { l: "Siap ditransfer", n: ready.length },
          { l: "Lewat 5 hari kerja", n: open.filter((p) => workdaysBetween(p.checkoutAt, now) > 5).length, warn: true },
        ].map((x) => (
          <div key={x.l} className="card p-4"><p className={`text-[28px] font-extrabold ${x.warn && x.n ? "text-sun-2" : "text-forest"}`}>{x.n}</p><p className="text-[13px] text-ink-2">{x.l}</p></div>
        ))}
      </section>

      <form action={markPaidAction} className="card overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
          <h2 className="font-bold">Antrian pembayaran</h2>
          <button className="btn-sun btn-sm" disabled={!ready.length}>Tandai terpilih sudah ditransfer</button>
        </div>
        <table className="tbl">
          <thead><tr><th></th><th>Pemilik / homestay</th><th>Reservasi</th><th>Check-out</th><th>Umur</th><th>Nominal</th><th>No. VA</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            {open.length === 0 && <tr><td colSpan={9} className="py-8 text-center text-ink-3">Tidak ada pembayaran tertunda.</td></tr>}
            {open.map((p) => {
              const age = workdaysBetween(p.checkoutAt, now);
              return (
                <tr key={p.id}>
                  <td>{p.status === "APPROVED_2" && <input type="checkbox" name="ids" value={p.id} defaultChecked className="h-4 w-4 accent-forest" aria-label={`Pilih ${p.reservation.code}`} />}</td>
                  <td>{p.homestay.owner.name}<span className="block text-[12px] text-ink-3">{p.homestay.name}</span></td>
                  <td>{p.reservation.code}<span className="block text-[12px] text-ink-3">{p.reservation.guestName}</span></td>
                  <td className="whitespace-nowrap">{tanggal(p.checkoutAt)}</td>
                  <td className={age > 5 ? "font-bold text-sun-2" : age > 3 ? "font-semibold text-amber-700" : ""}>{age} hari kerja</td>
                  <td className="font-semibold">{rupiah(p.amount)}</td>
                  <td className="font-mono text-[12px]">{p.vaNumber}</td>
                  <td><PayoutBadge status={p.status} />{p.approved1By && <span className="block text-[11.5px] text-ink-3">T1: {p.approved1By}</span>}</td>
                  <td>
                    {p.status === "PENDING" && <button formAction={approvePayoutAction.bind(null, p.id)} className="btn-primary btn-sm">Setujui (T1)</button>}
                    {p.status === "APPROVED_1" && (canL2 ? <button formAction={approvePayoutAction.bind(null, p.id)} className="btn-primary btn-sm">Setujui (T2)</button> : <span className="text-[12px] text-ink-3">Menunggu kepala keuangan</span>)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </form>

      <h2 className="mb-2 mt-8 font-bold">Transfer terakhir</h2>
      <div className="card overflow-x-auto">
        <table className="tbl"><thead><tr><th>Homestay</th><th>Reservasi</th><th>Check-out → transfer</th><th>Hari kerja</th><th>Nominal</th><th>Ref bank</th><th>Rekonsiliasi</th></tr></thead>
          <tbody>{paid.map((p) => { const d = workdaysBetween(p.checkoutAt, p.paidAt!); return (
            <tr key={p.id}><td>{p.homestay.name}</td><td>{p.reservation.code}</td><td className="whitespace-nowrap">{tanggal(p.checkoutAt)} → {tanggalJam(p.paidAt!)}</td><td className={d <= 5 ? "text-forest font-semibold" : "text-sun-2 font-semibold"}>{d}</td><td>{rupiah(p.amount)}</td><td className="font-mono text-[12px]">{p.bankRef}</td><td>{p.reconciled ? <span className="text-forest font-semibold">Cocok</span> : <span className="text-ink-3">Belum</span>}</td></tr>); })}</tbody>
        </table>
      </div>
    </div>
  );
}
