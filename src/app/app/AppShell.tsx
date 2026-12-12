"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Home, ListChecks, Plus, Wallet, UserRound } from "lucide-react";
import { ldb, type LocalUser } from "@/lib/offline/db";
import { startAutoSync, syncNow, type SyncSummary } from "@/lib/offline/store";

type Ctx = {
  user: LocalUser;
  online: boolean;
  pending: number;
  syncing: boolean;
  lastSync?: string;
  sync: () => Promise<void>;
};
const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp di luar AppShell");
  return c;
};

export default function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const user = useLiveQuery(() => ldb.meta.get("user").then((m) => (m?.value as LocalUser) ?? null), [], undefined);
  const lastSync = useLiveQuery(() => ldb.meta.get("lastSync").then((m) => m?.value as string | undefined), []);
  const pending = useLiveQuery(() => ldb.outbox.count(), [], 0);
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const handle = useCallback((s: SyncSummary) => {
    if (s.unauthorized) router.replace("/masuk");
  }, [router]);

  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);

  useEffect(() => {
    if (user === null) router.replace("/masuk");
    if (!user) return;
    return startAutoSync(handle);
  }, [user, router, handle]);

  const sync = useCallback(async () => {
    setSyncing(true);
    handle(await syncNow());
    setSyncing(false);
  }, [handle]);

  if (!user) return <div className="min-h-dvh grid place-items-center text-ink-3">Memuat…</div>;

  const tabs = [
    { href: "/app", label: "Beranda", icon: Home },
    { href: "/app/reservasi", label: "Reservasi", icon: ListChecks },
    { href: "/app/catat", label: "Catat tamu", icon: Plus, primary: true },
    { href: "/app/pembayaran", label: user.role === "AGENT" ? "Pendapatan" : "Pembayaran", icon: Wallet },
    { href: "/app/profil", label: "Profil", icon: UserRound },
  ];

  return (
    <AppCtx.Provider value={{ user, online, pending, syncing, lastSync, sync }}>
      <div className="min-h-dvh bg-[#e6ebe2] sm:py-6">
        <div className="relative mx-auto min-h-dvh max-w-[430px] bg-mist pb-28 sm:min-h-[calc(100dvh-3rem)] sm:rounded-[2rem] sm:shadow-[0_30px_80px_-30px_rgba(31,61,43,.45)] sm:ring-1 sm:ring-line overflow-hidden">
          {children}
          <nav aria-label="Navigasi utama" className="fixed bottom-0 left-1/2 z-30 w-full max-w-[430px] -translate-x-1/2 px-4 pb-4 sm:absolute">
            <ul className="flex items-center justify-between rounded-full bg-forest px-2 py-2 shadow-lg shadow-forest/30">
              {tabs.map((t) => {
                const active = t.href === "/app" ? path === "/app" : path.startsWith(t.href) || (t.href === "/app/reservasi" && path.startsWith("/app/r"));
                const Icon = t.icon;
                if (t.primary)
                  return (
                    <li key={t.href}>
                      <Link href={t.href} aria-label={t.label} className="grid h-12 w-12 place-items-center rounded-full bg-sun text-white shadow-md shadow-sun/40">
                        <Icon size={24} strokeWidth={2.5} />
                      </Link>
                    </li>
                  );
                return (
                  <li key={t.href}>
                    <Link href={t.href} className={`flex items-center gap-1.5 rounded-full px-3 py-2.5 text-[12.5px] font-semibold transition-colors ${active ? "bg-white text-forest" : "text-white/75 hover:text-white"}`}>
                      <Icon size={19} />
                      {active && <span>{t.label}</span>}
                      {!active && <span className="sr-only">{t.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </div>
    </AppCtx.Provider>
  );
}

/** Pita status sinyal & antrian kirim — elemen khas aplikasi ini. */
export function SyncBar() {
  const { online, pending, syncing, sync, lastSync } = useApp();
  const label = !online
    ? pending ? `Tanpa sinyal · ${pending} catatan tersimpan di HP` : "Tanpa sinyal · aplikasi tetap bisa dipakai"
    : syncing ? "Mengirim ke koperasi…"
    : pending ? `${pending} catatan menunggu kirim` : "Semua catatan sudah terkirim";
  return (
    <button onClick={sync} disabled={!online || syncing}
      className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left transition-colors ${!online ? "bg-sun-soft text-sun-2" : pending ? "bg-white text-ink ring-1 ring-line" : "bg-moss text-forest"}`}>
      <span className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-full ${!online ? "bg-sun text-white" : "bg-forest text-white"}`}>
        {online ? (
          <svg width="18" height="11" viewBox="0 0 20 12" aria-hidden>
            <path d="M1 6.5 4.5 10 11 2.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            {!pending && <path d="M6.5 7.6 9 10 15.5 2.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5.17-2.8M19 13a10 10 0 0 0-2.1-1.6M12 20h.01" /></svg>
        )}
        {syncing && <span className="absolute inset-0 animate-ping rounded-full bg-forest/30" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold leading-tight">{label}</span>
        <span className="block text-[12px] opacity-75">
          {!online ? "Data otomatis terkirim saat sinyal kembali" : lastSync ? `Terakhir sinkron ${new Date(lastSync).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}` : "Belum pernah sinkron"}
          {online && pending > 0 && " · ketuk untuk kirim sekarang"}
        </span>
      </span>
    </button>
  );
}

export function PageHead({ title, back, right }: { title: string; back?: string; right?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-20 flex items-center gap-3 bg-mist/90 px-5 pb-3 pt-5 backdrop-blur">
      {back && (
        <Link href={back} aria-label="Kembali" className="grid h-10 w-10 place-items-center rounded-full bg-white ring-1 ring-line">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </Link>
      )}
      <h1 className="flex-1 text-[20px] font-extrabold tracking-tight text-forest">{title}</h1>
      {right}
    </header>
  );
}
