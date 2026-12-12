"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Minus, Plus, TriangleAlert } from "lucide-react";
import { ldb, type Cached } from "@/lib/offline/db";
import { createReservationLocal, LocalError } from "@/lib/offline/store";
import { quote } from "@/lib/tariff";
import { isoDate, rupiah } from "@/lib/format";
import { SEASON_LABEL } from "@/lib/constants";
import { PageHead, useApp } from "../AppShell";

export default function Catat() {
  const router = useRouter();
  const { user, online } = useApp();
  const homestays = useLiveQuery(() => ldb.homestays.toArray(), [], []);
  const cached = useLiveQuery(() => ldb.meta.get("cached").then((m) => m?.value as Cached | undefined), []);
  const [homestayId, setHomestayId] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestCount, setGuestCount] = useState(2);
  const [checkIn, setCheckIn] = useState(isoDate(new Date()));
  const [checkOut, setCheckOut] = useState(isoDate(new Date(Date.now() + 86_400_000)));
  const [viaAgentId, setViaAgentId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!homestayId && homestays.length === 1) setHomestayId(homestays[0].id);
  }, [homestays, homestayId]);

  const h = homestays.find((x) => x.id === homestayId);
  const q = useMemo(() => {
    if (!h || !cached || checkOut <= checkIn) return null;
    return quote(h, checkIn, checkOut, 1, cached.tariff, cached.seasons);
  }, [h, cached, checkIn, checkOut]);
  const overCap = h ? guestCount > h.capacity : false;
  const step = !h ? 1 : !guestName || !guestPhone ? 2 : 3;

  async function save() {
    if (!h) return;
    setBusy(true); setError("");
    try {
      const r = await createReservationLocal(user, { homestayId: h.id, guestName, guestPhone, guestCount, checkIn, checkOut, viaAgentId: viaAgentId || null });
      router.replace(`/app/r?id=${r.id}&baru=1`);
    } catch (e) {
      setError(e instanceof LocalError ? e.message : "Gagal menyimpan. Coba lagi.");
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHead title="Catat tamu" back="/app" />
      <div className="px-5">
        <ol className="mb-5 grid grid-cols-3 gap-2" aria-label="Langkah">
          {["Pilih homestay", "Isi data tamu", "Simpan"].map((s, i) => (
            <li key={s} className={`rounded-full px-3 py-2 text-center text-[12px] font-semibold ${step > i + 1 ? "bg-moss text-forest" : step === i + 1 ? "bg-forest text-white" : "bg-white text-ink-3 ring-1 ring-line"}`}>
              {i + 1}. {s}
            </li>
          ))}
        </ol>

        {!online && (
          <p className="mb-4 rounded-2xl bg-sun-soft px-4 py-3 text-[13px] text-sun-2">
            Tanpa sinyal — catatan disimpan di HP dan otomatis terkirim saat sinyal kembali.
          </p>
        )}

        <section aria-labelledby="pilih">
          <h2 id="pilih" className="label">Homestay</h2>
          <div className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1">
            {homestays.map((x) => (
              <button key={x.id} onClick={() => setHomestayId(x.id)} aria-pressed={x.id === homestayId}
                className={`w-[170px] shrink-0 overflow-hidden rounded-2xl bg-white text-left ring-2 transition ${x.id === homestayId ? "ring-forest" : "ring-transparent"}`}>
                <img src={x.photoUrl || "/img/p3.jpg"} alt="" className="h-24 w-full object-cover" />
                <span className="block px-3 pb-3 pt-2">
                  <span className="block truncate text-[13.5px] font-bold text-ink">{x.name}</span>
                  <span className="block text-[12px] text-ink-3">{x.rooms} kamar · maks {x.capacity} tamu</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="mt-5 space-y-4">
          <div>
            <label className="label" htmlFor="nama">Nama tamu</label>
            <input id="nama" className="field" value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="cth. Budi Santoso" autoComplete="off" />
          </div>
          <div>
            <label className="label" htmlFor="hp">No. HP / WhatsApp tamu</label>
            <input id="hp" className="field" inputMode="tel" value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} placeholder="08…" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="ci">Datang</label>
              <input id="ci" type="date" className="field" value={checkIn} onChange={(e) => { setCheckIn(e.target.value); if (e.target.value >= checkOut) setCheckOut(isoDate(new Date(new Date(e.target.value).getTime() + 86_400_000))); }} />
            </div>
            <div>
              <label className="label" htmlFor="co">Pulang</label>
              <input id="co" type="date" className="field" value={checkOut} min={checkIn} onChange={(e) => setCheckOut(e.target.value)} />
            </div>
          </div>
          <div>
            <span className="label">Jumlah tamu</span>
            <div className={`flex items-center justify-between rounded-2xl bg-white px-2 py-2 ring-1 ${overCap ? "ring-red-300" : "ring-line"}`}>
              <button type="button" aria-label="Kurangi" onClick={() => setGuestCount((n) => Math.max(1, n - 1))} className="grid h-11 w-11 place-items-center rounded-full bg-mist text-forest"><Minus size={18} /></button>
              <span className="text-[22px] font-extrabold text-ink" aria-live="polite">{guestCount} <span className="text-[14px] font-medium text-ink-3">orang</span></span>
              <button type="button" aria-label="Tambah" onClick={() => setGuestCount((n) => n + 1)} className="grid h-11 w-11 place-items-center rounded-full bg-mist text-forest"><Plus size={18} /></button>
            </div>
            {h && (
              <p className={`mt-1.5 flex items-center gap-1.5 text-[12.5px] ${overCap ? "text-red-700 font-semibold" : "text-ink-3"}`}>
                {overCap && <TriangleAlert size={14} />}
                Kapasitas terdaftar {h.name}: {h.capacity} tamu{overCap ? " — kurangi jumlah tamu atau pindahkan ke homestay lain." : ""}
              </p>
            )}
          </div>
          {user.role === "OWNER" && (cached?.agents.length ?? 0) > 0 && (
            <div>
              <label className="label" htmlFor="agen">Tamu datang lewat agen? (opsional)</label>
              <select id="agen" className="field" value={viaAgentId} onChange={(e) => setViaAgentId(e.target.value)}>
                <option value="">Tidak, tamu langsung</option>
                {cached?.agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          )}
        </section>

        {q && h && (
          <section className="mt-5 rounded-2xl bg-forest p-4 text-white">
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] text-white/75">{q.nights} malam · tarif formula v{cached?.tariff.version}</span>
              <span className="text-[24px] font-extrabold">{rupiah(q.total)}</span>
            </div>
            <ul className="mt-2 space-y-0.5 text-[12.5px] text-white/80">
              {q.perNight.slice(0, 4).map((n) => (
                <li key={n.date} className="flex justify-between">
                  <span>{new Date(n.date).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" })} · musim {SEASON_LABEL[n.kind as keyof typeof SEASON_LABEL]}</span>
                  <span>{rupiah(n.rate)}</span>
                </li>
              ))}
              {q.perNight.length > 4 && <li>…</li>}
            </ul>
            <p className="mt-2 border-t border-white/15 pt-2 text-[12.5px] text-white/80">Diterima pemilik setelah komisi {cached?.tariff.commissionPct}%: <b className="text-white">{rupiah(q.ownerReceives)}</b></p>
          </section>
        )}

        {user.role === "AGENT" && (
          <p className="mt-4 text-[13px] text-ink-2">Setelah disimpan, pemilik homestay menerima SMS berisi kode OTP. Minta pemilik membacakan kodenya untuk mengonfirmasi.</p>
        )}

        {error && <p role="alert" className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-[14px] text-red-700">{error}</p>}
        <button onClick={save} disabled={!h || !guestName || !guestPhone || overCap || busy} className="btn-sun mt-5 w-full py-4 text-[16px]">
          {busy ? "Menyimpan…" : online ? "Simpan tamu" : "Simpan di HP"}
        </button>
      </div>
    </div>
  );
}
