"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { ldb, type LRequest } from "@/lib/offline/db";
import { acceptRequestLocal, LocalError, rejectRequestLocal } from "@/lib/offline/store";
import { rupiah, tanggal } from "@/lib/format";
import { PageHead, useApp } from "../AppShell";

const REASONS = ["Kamar tidak tersedia", "Pemilik sedang tidak menerima tamu", "Data pesanan tidak lengkap"];

function Card({ q }: { q: LRequest }) {
  const router = useRouter();
  const { user } = useApp();
  const h = useLiveQuery(() => ldb.homestays.get(q.homestayId), [q.homestayId]);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setErr("");
    try { await fn(); } catch (e) { setErr(e instanceof LocalError ? e.message : "Gagal. Coba lagi."); setBusy(false); }
  };
  const accept = async () => {
    const r = await acceptRequestLocal(user, q);
    router.replace(`/app/r?id=${r.id}&baru=1`);
  };
  return (
    <article className="card p-4">
      <p className="text-[12.5px] text-ink-3">{q.code} · {h?.name}</p>
      <p className="mt-0.5 text-[18px] font-extrabold text-ink">{q.guestName}</p>
      <p className="mt-1 text-[13.5px] text-ink-2">{tanggal(q.checkIn)} – {tanggal(q.checkOut)} · {q.guestCount} tamu · {q.rooms} kamar</p>
      <p className="text-[13.5px] text-ink-2">HP {q.guestPhone}</p>
      {q.note && <p className="mt-2 rounded-xl bg-mist px-3 py-2 text-[13px] text-ink-2">{q.note}</p>}
      <p className="mt-2 text-[17px] font-extrabold text-forest">{rupiah(q.estimatedTotal)}</p>
      {err && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-700">{err}</p>}
      {rejecting ? (
        <div className="mt-3 space-y-2">
          <label className="label" htmlFor={`why-${q.id}`}>Alasan menolak</label>
          <select id={`why-${q.id}`} className="field" value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map((x) => <option key={x}>{x}</option>)}</select>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-ghost" onClick={() => setRejecting(false)}>Tidak jadi</button>
            <button className="btn-danger" disabled={busy} onClick={() => run(() => rejectRequestLocal(q.id, reason))}>Ya, tolak</button>
          </div>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button className="btn-danger" onClick={() => setRejecting(true)}>Tolak</button>
          <button className="btn-primary" disabled={busy} onClick={() => run(accept)}>Terima</button>
        </div>
      )}
    </article>
  );
}

export default function Page() {
  const rows = useLiveQuery(() => ldb.requests.orderBy("createdAt").toArray(), []);
  return (
    <div>
      <PageHead title="Pesanan wisatawan" back="/app" />
      <div className="space-y-3 px-5">
        <p className="text-[13.5px] text-ink-2">Setelah diterima, pemilik homestay mendapat SMS berisi kode OTP untuk menyetujui tamu.</p>
        {rows?.length === 0 && <p className="card p-6 text-center text-[14px] text-ink-2">Belum ada pesanan baru.</p>}
        {rows?.map((q) => <Card key={q.id} q={q} />)}
      </div>
    </div>
  );
}
