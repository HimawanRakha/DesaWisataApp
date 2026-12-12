"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { quote, type SeasonRow, type TariffCfg } from "@/lib/tariff";
import { isoDate, rupiah } from "@/lib/format";

type Props = {
  homestay: { id: string; rooms: number; capacity: number; roomClass: string; facilities: string[] };
  agents: { id: string; name: string }[];
  cfg: TariffCfg;
  seasons: SeasonRow[];
};

const plus = (d: string, n: number) => isoDate(new Date(new Date(`${d}T12:00`).getTime() + n * 86_400_000));

export default function BookingForm({ homestay: h, agents, cfg, seasons }: Props) {
  const router = useRouter();
  const today = isoDate(new Date());
  const [f, setF] = useState({
    checkIn: plus(today, 1), checkOut: plus(today, 2), guestCount: Math.min(2, h.capacity), rooms: 1,
    guestName: "", guestPhone: "", note: "", agentId: agents[0].id,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const q = useMemo(
    () => (f.checkIn && f.checkOut > f.checkIn ? quote(h, f.checkIn, f.checkOut, f.rooms, cfg, seasons) : null),
    [h, f.checkIn, f.checkOut, f.rooms, cfg, seasons],
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/bookings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...f, homestayId: h.id }) });
      const body = await res.json().catch(() => ({}));
      if (res.ok) return router.push(`/pesan/${body.token}`);
      setError(body.error || "Pesanan gagal dikirim. Coba lagi.");
    } catch {
      setError("Pesanan gagal dikirim. Periksa koneksi lalu coba lagi.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="mt-5 space-y-3 border-t border-line pt-5">
      <h2 className="text-[17px] font-bold text-ink">Pesan lewat agen desa</h2>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="b-in">Datang</label>
          <input id="b-in" type="date" required min={today} className="field px-3" value={f.checkIn}
            onChange={(e) => { const v = e.target.value; set({ checkIn: v, ...(v && v >= f.checkOut ? { checkOut: plus(v, 1) } : {}) }); }} />
        </div>
        <div>
          <label className="label" htmlFor="b-out">Pulang</label>
          <input id="b-out" type="date" required min={f.checkIn ? plus(f.checkIn, 1) : today} className="field px-3" value={f.checkOut} onChange={(e) => set({ checkOut: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="b-n">Tamu</label>
          <select id="b-n" className="field" value={f.guestCount} onChange={(e) => set({ guestCount: Number(e.target.value) })}>
            {Array.from({ length: h.capacity }, (_, i) => <option key={i} value={i + 1}>{i + 1} orang</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="b-r">Kamar</label>
          <select id="b-r" className="field" value={f.rooms} onChange={(e) => set({ rooms: Number(e.target.value) })}>
            {Array.from({ length: h.rooms }, (_, i) => <option key={i} value={i + 1}>{i + 1} kamar</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="b-nama">Nama pemesan</label>
        <input id="b-nama" required maxLength={80} autoComplete="name" className="field" value={f.guestName} onChange={(e) => set({ guestName: e.target.value })} />
      </div>
      <div>
        <label className="label" htmlFor="b-hp">No. WhatsApp</label>
        <input id="b-hp" required type="tel" maxLength={25} autoComplete="tel" placeholder="08…" className="field" value={f.guestPhone} onChange={(e) => set({ guestPhone: e.target.value })} />
      </div>
      <div>
        <label className="label" htmlFor="b-note">Catatan (opsional)</label>
        <input id="b-note" maxLength={300} placeholder="cth. datang sore" className="field" value={f.note} onChange={(e) => set({ note: e.target.value })} />
      </div>
      {agents.length > 1 && (
        <div>
          <label className="label" htmlFor="b-ag">Agen</label>
          <select id="b-ag" className="field" value={f.agentId} onChange={(e) => set({ agentId: e.target.value })}>
            {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
      )}
      {q && (
        <p className="flex items-baseline justify-between rounded-2xl bg-mist px-4 py-3">
          <span className="text-[13px] text-ink-2">Perkiraan {q.nights} malam</span>
          <span className="text-[19px] font-extrabold text-forest">{rupiah(q.total)}</span>
        </p>
      )}
      {error && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[13.5px] text-red-700">{error}</p>}
      <button className="btn-sun w-full" disabled={busy || !q}>{busy ? "Mengirim…" : `Pesan ke ${agents.find((a) => a.id === f.agentId)?.name}`}</button>
      <p className="text-[12.5px] text-ink-3">Belum ada pembayaran di tahap ini. Agen memeriksa kamar dan meminta persetujuan pemilik, lalu Anda mendapat kode reservasi.</p>
    </form>
  );
}
