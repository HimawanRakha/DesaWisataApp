"use client";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Bell, LogIn, LogOut, UserPlus, TriangleAlert } from "lucide-react";
import { ldb } from "@/lib/offline/db";
import { SyncBar, useApp } from "./AppShell";
import ResCard from "./ResCard";
import { isoDate, rupiah } from "@/lib/format";

export default function Beranda() {
  const { user } = useApp();
  const homestays = useLiveQuery(() => ldb.homestays.toArray(), [], []);
  const res = useLiveQuery(() => ldb.reservations.toArray(), [], []);
  const payouts = useLiveQuery(() => ldb.payouts.toArray(), [], []);
  const issues = useLiveQuery(() => ldb.issues.filter((i) => !i.seen).toArray(), [], []);
  const requests = useLiveQuery(() => ldb.requests.count(), [], 0);
  const hmap = new Map(homestays.map((h) => [h.id, h]));
  const today = isoDate(new Date());
  const arrive = res.filter((r) => r.status === "CONFIRMED" && isoDate(r.checkIn) <= today);
  const leave = res.filter((r) => r.status === "CHECKED_IN" && isoDate(r.checkOut) <= today);
  const staying = res.filter((r) => r.status === "CHECKED_IN");
  const otp = res.filter((r) => r.status === "PENDING_OTP");
  const upcoming = res.filter((r) => r.status === "CONFIRMED" && isoDate(r.checkIn) > today).sort((a, b) => a.checkIn.localeCompare(b.checkIn)).slice(0, 3);
  const unpaid = payouts.filter((p) => p.status !== "PAID").reduce((s, p) => s + p.amount, 0);
  const first = user.name.replace(/^(Ibu|Pak|Bapak)\s+/i, "").split(" ")[0];
  const hour = new Date().getHours();
  const greet = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 18 ? "Selamat sore" : "Selamat malam";

  return (
    <div>
      <header className="relative overflow-hidden bg-forest px-5 pb-6 pt-6 text-white">
        <img src={homestays[0]?.photoUrl || "/img/p3.jpg"} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-white/15 text-[15px] font-bold ring-1 ring-white/30">{first[0]}</span>
            <div>
              <p className="text-[13px] text-white/75">{greet},</p>
              <p className="text-[17px] font-bold leading-tight">{user.name}</p>
            </div>
          </div>
          <Link href={requests > 0 ? "/app/pesanan" : "/app/reservasi?tab=otp"} aria-label="Pemberitahuan" className="relative grid h-11 w-11 place-items-center rounded-full bg-white/15 ring-1 ring-white/30">
            <Bell size={19} />
            {otp.length + requests > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-sun ring-2 ring-forest" />}
          </Link>
        </div>
        <p className="relative mt-5 text-[26px] font-extrabold leading-[1.15] tracking-tight">
          {user.role === "AGENT" ? "Siap mendampingi tamu hari ini?" : "Ada tamu yang perlu dicatat?"}
        </p>
        <p className="relative mt-1 text-[13.5px] text-white/80">
          {user.role === "AGENT" ? `${homestays.length} homestay di wilayah layanan Anda` : homestays.map((h) => h.name).join(" · ")}
        </p>
      </header>

      <div className="space-y-5 px-5 pt-5">
        <SyncBar />

        {requests > 0 && (
          <Link href="/app/pesanan" className="flex items-center justify-between gap-3 rounded-2xl bg-sun-soft p-4 text-sun-2">
            <span><span className="block text-[15px] font-bold">{requests} pesanan wisatawan baru</span><span className="block text-[13px]">Wisatawan menunggu jawaban Anda</span></span>
            <span className="btn-sun btn-sm">Buka</span>
          </Link>
        )}

        {issues.length > 0 && (
          <div className="rounded-2xl bg-red-50 p-4 text-red-800">
            <p className="flex items-center gap-2 text-[14px] font-bold"><TriangleAlert size={17} /> {issues.length} catatan perlu dicek</p>
            <ul className="mt-2 space-y-1 text-[13px]">
              {issues.slice(0, 3).map((i) => <li key={i.id}>• {i.message}</li>)}
            </ul>
            <button className="mt-2 text-[13px] font-semibold underline" onClick={() => ldb.issues.toCollection().modify({ seen: true })}>Tandai sudah dibaca</button>
          </div>
        )}

        <section className="grid grid-cols-3 gap-2.5">
          {[
            { n: arrive.length, l: "Datang hari ini" },
            { n: staying.length, l: "Sedang menginap" },
            { n: leave.length, l: "Pulang hari ini" },
          ].map((s) => (
            <div key={s.l} className="card px-3 py-3.5">
              <p className="text-[26px] font-extrabold leading-none text-forest">{s.n}</p>
              <p className="mt-1.5 text-[12px] leading-tight text-ink-2">{s.l}</p>
            </div>
          ))}
        </section>

        <section className="grid grid-cols-3 gap-2.5">
          <Link href="/app/catat" className="flex flex-col items-start gap-2 rounded-2xl bg-sun p-3.5 text-white">
            <UserPlus size={22} /><span className="text-[13.5px] font-bold leading-tight">Catat tamu baru</span>
          </Link>
          <Link href="/app/reservasi?tab=datang" className="flex flex-col items-start gap-2 rounded-2xl bg-white p-3.5 text-forest ring-1 ring-line">
            <LogIn size={22} /><span className="text-[13.5px] font-bold leading-tight">Check-in tamu</span>
          </Link>
          <Link href="/app/reservasi?tab=menginap" className="flex flex-col items-start gap-2 rounded-2xl bg-white p-3.5 text-forest ring-1 ring-line">
            <LogOut size={22} /><span className="text-[13.5px] font-bold leading-tight">Check-out tamu</span>
          </Link>
        </section>

        {otp.length > 0 && (
          <section>
            <h2 className="mb-2.5 text-[16px] font-bold text-ink">{user.role === "OWNER" ? "Agen minta konfirmasi Anda" : "Menunggu OTP pemilik"}</h2>
            <div className="space-y-2.5">{otp.map((r) => <ResCard key={r.id} r={r} h={hmap.get(r.homestayId)} />)}</div>
          </section>
        )}

        {(arrive.length > 0 || leave.length > 0) && (
          <section>
            <h2 className="mb-2.5 text-[16px] font-bold text-ink">Perlu ditindak hari ini</h2>
            <div className="space-y-2.5">{[...arrive, ...leave].map((r) => <ResCard key={r.id} r={r} h={hmap.get(r.homestayId)} />)}</div>
          </section>
        )}

        <section>
          <div className="mb-2.5 flex items-baseline justify-between">
            <h2 className="text-[16px] font-bold text-ink">Tamu berikutnya</h2>
            <Link href="/app/reservasi" className="text-[13px] font-semibold text-forest-3">Lihat semua</Link>
          </div>
          {upcoming.length ? (
            <div className="space-y-2.5">{upcoming.map((r) => <ResCard key={r.id} r={r} h={hmap.get(r.homestayId)} />)}</div>
          ) : (
            <p className="card p-5 text-center text-[14px] text-ink-2">Belum ada tamu terjadwal. Ketuk tombol oranye untuk mencatat tamu.</p>
          )}
        </section>

        {user.role === "OWNER" && (
          <Link href="/app/pembayaran" className="card flex items-center justify-between p-4">
            <span>
              <span className="block text-[13px] text-ink-2">Pembayaran sedang diproses</span>
              <span className="block text-[20px] font-extrabold text-forest">{rupiah(unpaid)}</span>
            </span>
            <span className="btn-ghost btn-sm">Lihat status</span>
          </Link>
        )}
      </div>
    </div>
  );
}
