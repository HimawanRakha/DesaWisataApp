"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Search } from "lucide-react";
import { ldb, type LReservation } from "@/lib/offline/db";
import { PageHead } from "../AppShell";
import ResCard from "../ResCard";
import { isoDate } from "@/lib/format";

const TABS = [
  { key: "datang", label: "Akan datang", f: (r: LReservation) => r.status === "CONFIRMED" },
  { key: "otp", label: "Menunggu OTP", f: (r: LReservation) => r.status === "PENDING_OTP" },
  { key: "menginap", label: "Menginap", f: (r: LReservation) => r.status === "CHECKED_IN" },
  { key: "selesai", label: "Selesai", f: (r: LReservation) => r.status === "CHECKED_OUT" },
  { key: "batal", label: "Batal", f: (r: LReservation) => r.status === "CANCELLED" },
];

function List() {
  const sp = useSearchParams();
  const [tab, setTab] = useState(sp.get("tab") || "datang");
  const [q, setQ] = useState("");
  const homestays = useLiveQuery(() => ldb.homestays.toArray(), [], []);
  const all = useLiveQuery(() => ldb.reservations.toArray(), [], []);
  const hmap = new Map(homestays.map((h) => [h.id, h]));
  const t = TABS.find((x) => x.key === tab) ?? TABS[0];
  const rows = all
    .filter(t.f)
    .filter((r) => !q || `${r.guestName} ${r.code} ${hmap.get(r.homestayId)?.name}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (t.key === "selesai" || t.key === "batal" ? b.checkIn.localeCompare(a.checkIn) : a.checkIn.localeCompare(b.checkIn)));
  const today = isoDate(new Date());

  return (
    <div>
      <PageHead title="Reservasi" />
      <div className="px-5">
        <label className="relative block">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" />
          <input className="field pl-11" placeholder="Cari nama tamu atau kode" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari reservasi" />
        </label>
        <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1" role="tablist">
          {TABS.map((x) => {
            const n = all.filter(x.f).length;
            return (
              <button key={x.key} role="tab" aria-selected={tab === x.key} onClick={() => setTab(x.key)}
                className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-semibold ${tab === x.key ? "bg-forest text-white" : "bg-white text-ink-2 ring-1 ring-line"}`}>
                {x.label} <span className="opacity-70">{n}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-4 space-y-2.5">
          {rows.length === 0 && <p className="card p-6 text-center text-[14px] text-ink-2">Tidak ada reservasi di kelompok ini.</p>}
          {rows.map((r, i) => {
            const label = t.key === "datang" ? (isoDate(r.checkIn) <= today ? "Hari ini" : null) : null;
            const prev = rows[i - 1];
            const showToday = label && (!prev || isoDate(prev.checkIn) > today);
            return (
              <div key={r.id}>
                {showToday && <p className="mb-2 text-[12.5px] font-semibold text-sun-2">Datang hari ini</p>}
                <ResCard r={r} h={hmap.get(r.homestayId)} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense><List /></Suspense>;
}
