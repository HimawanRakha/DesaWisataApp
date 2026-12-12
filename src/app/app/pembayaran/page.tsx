"use client";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { ldb } from "@/lib/offline/db";
import { PayoutBadge } from "@/components/ui";
import { rupiah, tanggal, workdaysBetween } from "@/lib/format";
import { PageHead, useApp } from "../AppShell";

function OwnerPayouts() {
  const payouts = useLiveQuery(() => ldb.payouts.toArray(), [], []);
  const pending = payouts.filter((p) => p.status !== "PAID");
  const paid = payouts.filter((p) => p.status === "PAID");
  const month = new Date().getMonth();
  const paidThisMonth = paid.filter((p) => new Date(p.paidAt!).getMonth() === month).reduce((s, p) => s + p.amount, 0);
  const avg = paid.slice(0, 10).reduce((s, p) => s + workdaysBetween(p.checkoutAt, p.paidAt!), 0) / Math.max(1, Math.min(10, paid.length));
  return (
    <div className="space-y-4 px-5">
      <section className="rounded-[1.25rem] bg-forest p-5 text-white">
        <p className="text-[13px] text-white/75">Sedang diproses</p>
        <p className="text-[30px] font-extrabold leading-tight">{rupiah(pending.reduce((s, p) => s + p.amount, 0))}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/15 pt-3 text-[13px]">
          <div><p className="text-white/70">Diterima bulan ini</p><p className="text-[16px] font-bold">{rupiah(paidThisMonth)}</p></div>
          <div><p className="text-white/70">Rata-rata cair</p><p className="text-[16px] font-bold">{avg.toLocaleString("id-ID", { maximumFractionDigits: 1 })} hari kerja</p></div>
        </div>
      </section>
      <p className="text-[13px] text-ink-2">Target koperasi: uang sampai ke rekening Anda paling lambat 5 hari kerja setelah tamu check-out.</p>
      {[{ t: "Diproses", rows: pending }, { t: "Sudah ditransfer", rows: paid.slice(0, 20) }].map((g) => (
        <section key={g.t}>
          <h2 className="mb-2 text-[15px] font-bold text-ink">{g.t}</h2>
          {g.rows.length === 0 && <p className="card p-5 text-center text-[13.5px] text-ink-2">Tidak ada.</p>}
          <ul className="space-y-2">
            {g.rows.map((p) => {
              const age = workdaysBetween(p.checkoutAt, p.paidAt ?? new Date());
              return (
                <li key={p.id}>
                  <Link href={`/app/r?id=${p.reservationId}`} className="card flex items-center justify-between gap-3 p-3.5">
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-semibold">{p.reservation?.guestName}</span>
                      <span className="block text-[12px] text-ink-3">Check-out {tanggal(p.checkoutAt)} · {age} hari kerja</span>
                      <span className="mt-1 block"><PayoutBadge status={p.status} /></span>
                    </span>
                    <span className="text-[15px] font-extrabold text-forest">{rupiah(p.amount)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function AgentIncome() {
  const fees = useLiveQuery(() => ldb.agentFees.toArray(), [], []);
  const res = useLiveQuery(() => ldb.reservations.toArray(), [], []);
  const d30 = Date.now() - 30 * 86_400_000;
  const recent = fees.filter((f) => new Date(f.createdAt).getTime() >= d30);
  const sum = (k?: string) => recent.filter((f) => !k || f.kind === k).reduce((s, f) => s + f.amount, 0);
  const assisted = res.filter((r) => r.assisted).length;
  return (
    <div className="space-y-4 px-5">
      <section className="rounded-[1.25rem] bg-forest p-5 text-white">
        <p className="text-[13px] text-white/75">Pendapatan 30 hari terakhir</p>
        <p className="text-[30px] font-extrabold leading-tight">{rupiah(sum())}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/15 pt-3 text-[13px]">
          <div><p className="text-white/70">Bagi hasil komisi</p><p className="text-[16px] font-bold">{rupiah(sum("COMMISSION_SHARE"))}</p></div>
          <div><p className="text-white/70">Biaya pendampingan</p><p className="text-[16px] font-bold">{rupiah(sum("ASSIST_FEE"))}</p></div>
        </div>
      </section>
      <p className="text-[13px] text-ink-2">Setiap tamu yang Anda catat atas nama pemilik (mode terbantu) memberi biaya pendampingan Rp5.000, dibayar saat tamu check-out. Total transaksi terbantu: {assisted}.</p>
      <ul className="space-y-2">
        {fees.slice(0, 30).map((f) => (
          <li key={f.id} className="card flex items-center justify-between p-3.5">
            <span>
              <span className="block text-[14px] font-semibold">{f.reservation.guestName}</span>
              <span className="block text-[12px] text-ink-3">{f.kind === "ASSIST_FEE" ? "Biaya pendampingan" : "Bagi hasil komisi"} · {tanggal(f.createdAt)}</span>
            </span>
            <span className="font-bold text-forest">{rupiah(f.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Page() {
  const { user } = useApp();
  return (
    <div>
      <PageHead title={user.role === "AGENT" ? "Pendapatan saya" : "Pembayaran"} />
      {user.role === "AGENT" ? <AgentIncome /> : <OwnerPayouts />}
    </div>
  );
}
