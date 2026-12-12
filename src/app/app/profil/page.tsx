"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { MapPin, ShieldCheck, Smartphone } from "lucide-react";
import { ldb, deviceId, type Cached } from "@/lib/offline/db";
import { logoutLocal } from "@/lib/offline/store";
import { ROLES, ROOM_CLASSES, FACILITIES } from "@/lib/constants";
import { rupiah, tanggalJam } from "@/lib/format";
import { PageHead, SyncBar, useApp } from "../AppShell";

export default function Profil() {
  const router = useRouter();
  const { user, pending, lastSync } = useApp();
  const homestays = useLiveQuery(() => ldb.homestays.toArray(), [], []);
  const cached = useLiveQuery(() => ldb.meta.get("cached").then((m) => m?.value as Cached | undefined), []);
  const [dev, setDev] = useState("");
  useEffect(() => { deviceId().then(setDev); }, []);

  async function logout() {
    if (pending > 0 && !confirm(`${pending} catatan belum terkirim. Catatan tetap disimpan di HP ini dan terkirim saat Anda masuk lagi. Keluar sekarang?`)) return;
    await logoutLocal();
    router.replace("/masuk");
  }

  return (
    <div>
      <PageHead title="Profil" />
      <div className="space-y-4 px-5">
        <section className="card flex items-center gap-4 p-4">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-forest text-[20px] font-bold text-white">{user.name.replace(/^(Ibu|Pak|Bapak)\s+/i, "")[0]}</span>
          <div>
            <p className="text-[17px] font-bold">{user.name}</p>
            <p className="text-[13px] text-ink-2">{ROLES[user.role]} · {user.email}</p>
            {cached?.kecamatan && <p className="text-[12.5px] text-ink-3">Kecamatan {cached.kecamatan.name}</p>}
          </div>
        </section>
        <SyncBar />
        <section className="card divide-y divide-line">
          <div className="flex items-center gap-3 p-4 text-[13.5px]"><Smartphone size={18} className="text-forest-3" /><span className="flex-1">ID perangkat</span><span className="font-mono text-[12px] text-ink-2">{dev}</span></div>
          <div className="flex items-center gap-3 p-4 text-[13.5px]"><ShieldCheck size={18} className="text-forest-3" /><span className="flex-1">Sinkron terakhir</span><span className="text-ink-2">{lastSync ? tanggalJam(lastSync) : "—"}</span></div>
        </section>

        <section>
          <h2 className="mb-2 text-[15px] font-bold">{user.role === "AGENT" ? "Homestay di wilayah layanan" : "Homestay saya"}</h2>
          <ul className="space-y-2.5">
            {homestays.map((h) => (
              <li key={h.id} className="card overflow-hidden">
                <div className="flex gap-3 p-3">
                  <img src={h.photoUrl || "/img/p3.jpg"} alt="" className="h-16 w-16 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1 text-[13px]">
                    <p className="text-[14.5px] font-bold">{h.name}</p>
                    <p className="flex items-center gap-1 text-ink-3"><MapPin size={13} />{h.village}</p>
                    <p className="text-ink-2">{ROOM_CLASSES[h.roomClass as keyof typeof ROOM_CLASSES]} · {h.rooms} kamar · maks {h.capacity} tamu {h.capacityVerified ? "(terverifikasi)" : "(belum diverifikasi)"}</p>
                    <p className="text-ink-3">{h.facilities.map((f) => FACILITIES[f]).join(", ")}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {cached && (
          <section className="card p-4 text-[13px]">
            <p className="font-bold text-[14.5px]">Formula tarif v{cached.tariff.version}</p>
            <p className="mt-1 text-ink-2">Tarif per malam = harga dasar kelas × faktor musim + tambahan fasilitas. Formula terbuka ini disahkan forum pengelola homestay.</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {Object.entries(cached.tariff.basePrices).map(([k, v]) => (
                <div key={k} className="rounded-xl bg-mist p-2 text-center"><p className="text-[11.5px] text-ink-3">{ROOM_CLASSES[k as keyof typeof ROOM_CLASSES]}</p><p className="font-bold">{rupiah(v)}</p></div>
              ))}
            </div>
            <p className="mt-2 text-ink-3">Faktor musim: sepi ×{cached.tariff.seasonFactors.LOW}, normal ×{cached.tariff.seasonFactors.NORMAL}, ramai ×{cached.tariff.seasonFactors.HIGH}. Komisi koperasi {cached.tariff.commissionPct}%.</p>
          </section>
        )}
        <button className="btn-danger w-full" onClick={logout}>Keluar</button>
      </div>
    </div>
  );
}
