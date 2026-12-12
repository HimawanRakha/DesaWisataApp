"use client";
import { useState } from "react";
import { MapPin } from "lucide-react";
import { CHECKLIST } from "@/lib/constants";
import { saveInspectionAction } from "../../actions";

export default function InspectionForm({ homestays, selected }: { homestays: { id: string; name: string; capacity: number; rooms: number }[]; selected?: string }) {
  const [hid, setHid] = useState(selected ?? homestays[0]?.id);
  const [guests, setGuests] = useState(0);
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [geoMsg, setGeoMsg] = useState("");
  const h = homestays.find((x) => x.id === hid);
  const over = h ? guests > h.capacity : false;
  return (
    <form action={saveInspectionAction} className="card space-y-5 p-6">
      <div><label className="label" htmlFor="hs">Homestay</label>
        <select id="hs" name="homestayId" className="field" value={hid} onChange={(e) => setHid(e.target.value)}>{homestays.map((x) => <option key={x.id} value={x.id}>{x.name} (kapasitas {x.capacity})</option>)}</select></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="og">Tamu yang sedang menginap</label><input id="og" name="observedGuests" type="number" min={0} className={`field ${over ? "border-red-400" : ""}`} value={guests} onChange={(e) => setGuests(+e.target.value)} />
          {over && <p className="mt-1 text-[12.5px] font-semibold text-red-700">Melebihi kapasitas terdaftar {h?.capacity}. Inspeksi otomatis tidak patuh.</p>}</div>
        <div><label className="label" htmlFor="ob">Tempat tidur terhitung</label><input id="ob" name="observedBeds" type="number" min={0} className="field" defaultValue={(h?.rooms ?? 1) * 2} /></div>
      </div>
      <fieldset>
        <legend className="label">Checklist</legend>
        <ul className="divide-y divide-line rounded-2xl ring-1 ring-line">
          {CHECKLIST.map((c) => (
            <li key={c.key}><label className="flex items-center gap-3 px-4 py-3 text-[14px]"><input type="checkbox" name={`c_${c.key}`} defaultChecked className="h-5 w-5 accent-forest" />{c.label}</label></li>
          ))}
        </ul>
      </fieldset>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-ghost btn-sm" onClick={() => { setGeoMsg("Mengambil lokasi…"); navigator.geolocation?.getCurrentPosition((p) => { setGeo({ lat: p.coords.latitude, lng: p.coords.longitude }); setGeoMsg(`Lokasi tercatat (±${Math.round(p.coords.accuracy)} m)`); }, () => setGeoMsg("Izin lokasi ditolak.")); }}><MapPin size={15} /> Tandai lokasi inspeksi</button>
        <span className="text-[12.5px] text-ink-3">{geoMsg}</span>
        {geo && <><input type="hidden" name="lat" value={geo.lat} /><input type="hidden" name="lng" value={geo.lng} /></>}
      </div>
      <div><label className="label" htmlFor="notes">Catatan temuan</label><textarea id="notes" name="notes" rows={3} className="field" /></div>
      <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" name="verifyCapacity" defaultChecked className="h-5 w-5 accent-forest" /> Tandai kapasitas terverifikasi bila patuh</label>
      <button className="btn-primary">Simpan hasil inspeksi</button>
    </form>
  );
}
