"use client";
import { useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/ui";
import { ldb, setMeta } from "@/lib/offline/db";
import { pull } from "@/lib/offline/store";

const DEMO = [
  { email: "pemilik@desawisata.id", who: "Ibu Sri Wahyuni", role: "Pemilik homestay", where: "Aplikasi HP" },
  { email: "agen@desawisata.id", who: "Agus Prasetyo", role: "Agen pendamping", where: "Aplikasi HP" },
  { email: "admin@desawisata.id", who: "Wayan Sudarsana", role: "Pengurus koperasi", where: "Web admin" },
  { email: "keuangan@desawisata.id", who: "Dewi Lestari", role: "Staf keuangan", where: "Web admin" },
  { email: "kepalakeuangan@desawisata.id", who: "Hendra Gunawan", role: "Kepala keuangan", where: "Web admin" },
  { email: "mutu@desawisata.id", who: "Rina Marlina", role: "Petugas mutu", where: "Web admin" },
];

export default function Masuk() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e?: React.FormEvent, override?: { email: string; password: string }) {
    e?.preventDefault();
    const cred = override ?? { email, password };
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cred) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Gagal masuk");
      if (body.user.role === "OWNER" || body.user.role === "AGENT") {
        const prev = (await ldb.meta.get("user"))?.value as { id: string } | undefined;
        if (prev && prev.id !== body.user.id) await Promise.all([ldb.reservations.clear(), ldb.outbox.clear(), ldb.requests.clear(), ldb.issues.clear()]);
        await setMeta("user", body.user);
        await pull();
      }
      window.location.href = body.redirect;
    } catch (err) {
      setError(navigator.onLine ? (err as Error).message : "Tidak ada sinyal. Masuk pertama kali butuh internet; setelah itu aplikasi bisa dipakai offline.");
      setBusy(false);
    }
  }

  return (
    <main className="min-h-dvh grid lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden lg:block overflow-hidden">
        <img src="/img/p3.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/40 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-12 text-white">
          <Logo light />
          <p className="mt-6 max-w-md text-[28px] font-bold leading-tight">Buku tamu dan buku kas homestay, dalam satu aplikasi yang tetap jalan saat sinyal hilang.</p>
          <p className="mt-3 max-w-md text-white/80">Pilot di Imogiri, Pujut, dan Ubud.</p>
        </div>
      </section>
      <section className="flex flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-md">
          <div className="lg:hidden mb-8"><Logo /></div>
          <h1 className="text-[28px] font-extrabold tracking-tight text-forest">Masuk</h1>
          <p className="mt-1 text-ink-2">Pakai akun yang diberikan koperasi.</p>
          <form onSubmit={submit} className="mt-7 space-y-4">
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" className="field" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="label" htmlFor="pw">Kata sandi</label>
              <input id="pw" className="field" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {error && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button className="btn-primary w-full" disabled={busy}>{busy ? "Memeriksa…" : "Masuk"}</button>
          </form>

          <div className="mt-9">
            <p className="text-sm font-semibold text-ink">Akun demo</p>
            <p className="text-[13px] text-ink-3">Kata sandi semua akun: demo123. Klik untuk langsung masuk.</p>
            <ul className="mt-3 divide-y divide-line card overflow-hidden">
              {DEMO.map((d) => (
                <li key={d.email}>
                  <button type="button" disabled={busy} onClick={() => submit(undefined, { email: d.email, password: "demo123" })}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-mist">
                    <span>
                      <span className="block text-[14px] font-semibold text-ink">{d.who}</span>
                      <span className="block text-[12.5px] text-ink-3">{d.role} · {d.email}</span>
                    </span>
                    <span className="text-[12px] font-medium text-forest-3 shrink-0">{d.where}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-8 text-sm text-ink-3"><Link href="/" className="underline">Kembali ke portal wisatawan</Link></p>
        </div>
      </section>
    </main>
  );
}
