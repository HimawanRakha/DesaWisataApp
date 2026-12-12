"use client";
import { useState } from "react";
import { MapPin } from "lucide-react";
import { FACILITIES, ROOM_CLASSES } from "@/lib/constants";
import { saveHomestay } from "../actions";

type H = { id: string; name: string; ownerId: string; kecamatanId: string; village: string; address: string; lat: number; lng: number; rooms: number; capacity: number; roomClass: string; facilities: string; description: string; photoUrl: string | null };

export default function HomestayForm({ h, owners, kecs, photos }: { h?: H; owners: { id: string; name: string; kecamatanId: string | null }[]; kecs: { id: string; name: string; code: string }[]; photos: string[] }) {
  const [lat, setLat] = useState(h?.lat ?? -7.93);
  const [lng, setLng] = useState(h?.lng ?? 110.39);
  const [kec, setKec] = useState(h?.kecamatanId ?? kecs[0]?.id);
  const [geoMsg, setGeoMsg] = useState("");
  const fac: string[] = h ? JSON.parse(h.facilities) : ["SARAPAN"];
  const geotag = () => {
    if (!navigator.geolocation) return setGeoMsg("Perangkat tidak mendukung GPS.");
    setGeoMsg("Mengambil lokasi…");
    navigator.geolocation.getCurrentPosition(
      (p) => { setLat(+p.coords.latitude.toFixed(6)); setLng(+p.coords.longitude.toFixed(6)); setGeoMsg(`Akurasi ±${Math.round(p.coords.accuracy)} m`); },
      () => setGeoMsg("Izin lokasi ditolak. Isi koordinat secara manual."),
    );
  };
  return (
    <form action={saveHomestay} className="card grid gap-4 p-6 md:grid-cols-2">
      {h && <input type="hidden" name="id" value={h.id} />}
      <div className="md:col-span-2"><label className="label" htmlFor="name">Nama homestay</label><input id="name" name="name" className="field" defaultValue={h?.name} required /></div>
      <div><label className="label" htmlFor="kec">Kecamatan</label>
        <select id="kec" name="kecamatanId" className="field" value={kec} onChange={(e) => setKec(e.target.value)}>{kecs.map((k) => <option key={k.id} value={k.id}>{k.code} · {k.name}</option>)}</select></div>
      <div><label className="label" htmlFor="owner">Pemilik</label>
        <select id="owner" name="ownerId" className="field" defaultValue={h?.ownerId}>{owners.filter((o) => o.kecamatanId === kec).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></div>
      <div><label className="label" htmlFor="village">Desa</label><input id="village" name="village" className="field" defaultValue={h?.village} required /></div>
      <div><label className="label" htmlFor="address">Alamat</label><input id="address" name="address" className="field" defaultValue={h?.address} required /></div>
      <div className="md:col-span-2">
        <span className="label">Lokasi (geotag)</span>
        <div className="flex flex-wrap items-center gap-2">
          <input aria-label="Lintang" name="lat" type="number" step="any" className="field max-w-[180px]" value={lat} onChange={(e) => setLat(+e.target.value)} />
          <input aria-label="Bujur" name="lng" type="number" step="any" className="field max-w-[180px]" value={lng} onChange={(e) => setLng(+e.target.value)} />
          <button type="button" onClick={geotag} className="btn-ghost btn-sm"><MapPin size={15} /> Pakai lokasi saya</button>
          <a className="text-[13px] text-forest-3 underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`}>Lihat di peta</a>
          {geoMsg && <span className="text-[12.5px] text-ink-3">{geoMsg}</span>}
        </div>
      </div>
      <div><label className="label" htmlFor="rooms">Jumlah kamar</label><input id="rooms" name="rooms" type="number" min={1} className="field" defaultValue={h?.rooms ?? 2} /></div>
      <div><label className="label" htmlFor="cap">Kapasitas tamu terdaftar</label><input id="cap" name="capacity" type="number" min={1} className="field" defaultValue={h?.capacity ?? 4} />
        <p className="mt-1 text-[12px] text-ink-3">Mengubah kapasitas membatalkan status terverifikasi sampai diinspeksi ulang.</p></div>
      <div><label className="label" htmlFor="cls">Kelas kamar (untuk formula tarif)</label>
        <select id="cls" name="roomClass" className="field" defaultValue={h?.roomClass ?? "STANDAR"}>{Object.entries(ROOM_CLASSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <div><label className="label" htmlFor="photo">Foto</label>
        <select id="photo" name="photoUrl" className="field" defaultValue={h?.photoUrl ?? photos[0]}>{photos.map((p) => <option key={p} value={p}>{p}</option>)}</select></div>
      <fieldset className="md:col-span-2">
        <legend className="label">Fasilitas</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(FACILITIES).map(([k, v]) => (
            <label key={k} className="flex items-center gap-2 rounded-full bg-mist px-3 py-2 text-[13px] ring-1 ring-line has-[:checked]:bg-moss has-[:checked]:ring-forest-3">
              <input type="checkbox" name={`f_${k}`} defaultChecked={fac.includes(k)} className="accent-forest" /> {v}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="md:col-span-2"><label className="label" htmlFor="desc">Deskripsi untuk portal wisatawan</label><textarea id="desc" name="description" rows={3} className="field" defaultValue={h?.description} /></div>
      <div className="md:col-span-2 flex justify-end"><button className="btn-primary">{h ? "Simpan perubahan" : "Daftarkan homestay"}</button></div>
    </form>
  );
}
