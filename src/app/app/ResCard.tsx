"use client";
import Link from "next/link";
import type { LHomestay, LReservation } from "@/lib/offline/db";
import { StatusBadge } from "@/components/ui";
import SyncTicks from "@/components/SyncTicks";
import { rupiah, tanggalPendek } from "@/lib/format";

export default function ResCard({ r, h, showHomestay = true }: { r: LReservation; h?: LHomestay; showHomestay?: boolean }) {
  return (
    <Link href={`/app/r?id=${r.id}`} className="card flex gap-3 p-3 pr-4 hover:ring-forest-3 transition-shadow">
      <img src={h?.photoUrl || "/img/p3.jpg"} alt="" className="h-[72px] w-[72px] shrink-0 rounded-2xl object-cover" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="truncate text-[15px] font-bold text-ink">{r.guestName}</p>
          <SyncTicks pending={r.pending} />
        </div>
        <p className="truncate text-[12.5px] text-ink-2">
          {showHomestay && h ? `${h.name} · ` : ""}{tanggalPendek(r.checkIn)} – {tanggalPendek(r.checkOut)} · {r.guestCount} tamu
        </p>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <StatusBadge status={r.status} />
          <span className="text-[13px] font-semibold text-forest">{rupiah(r.totalAmount)}</span>
        </div>
      </div>
    </Link>
  );
}
