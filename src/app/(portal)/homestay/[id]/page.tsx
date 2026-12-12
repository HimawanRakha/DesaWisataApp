import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, MapPin, MessageCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { activeTariff } from "@/lib/reservations";
import { nightlyRate } from "@/lib/tariff";
import { FACILITIES, ROOM_CLASSES, SEASON_LABEL } from "@/lib/constants";
import { rupiah, tanggal } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = await prisma.homestay.findUnique({ where: { id }, include: { kecamatan: true, owner: true, inspections: { orderBy: { date: "desc" }, take: 1 } } });
  if (!h || h.status !== "ACTIVE") notFound();
  const { cfg, seasons } = await activeTariff();
  const agents = await prisma.user.findMany({ where: { role: "AGENT", kecamatanId: h.kecamatanId, active: true } });
  const fac = JSON.parse(h.facilities) as string[];
  const upcoming = seasons.filter((s) => s.endDate >= new Date()).slice(0, 3);
  const wa = (phone: string) => `https://wa.me/${phone.replace(/^0/, "62")}?text=${encodeURIComponent(`Halo, saya ingin menanyakan ketersediaan ${h.name} (${h.code}).`)}`;
  return (
    <main className="mx-auto max-w-6xl px-5 pt-6">
      <Link href="/#homestay" className="text-[14px] text-forest-3 underline">← Semua homestay</Link>
      <div className="mt-4 grid gap-3 sm:grid-cols-[2fr_1fr]">
        <img src={h.photoUrl || "/img/p3.jpg"} alt={h.name} className="aspect-[16/10] w-full rounded-[1.5rem] object-cover" />
        <div className="hidden grid-rows-2 gap-3 sm:grid">
          <img src="/img/room1.jpg" alt="" className="h-full w-full rounded-[1.5rem] object-cover" />
          <img src="/img/p9.jpg" alt="" className="h-full w-full rounded-[1.5rem] object-cover" />
        </div>
      </div>
      <div className="mt-8 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <p className="flex items-center gap-1.5 text-[14px] text-ink-2"><MapPin size={15} /> {h.address}</p>
          <h1 className="mt-1 text-[36px] font-extrabold leading-tight tracking-tight text-forest">{h.name}</h1>
          <p className="mt-1 text-[15px] text-ink-2">{ROOM_CLASSES[h.roomClass as keyof typeof ROOM_CLASSES]} · {h.rooms} kamar · maksimal {h.capacity} tamu · dikelola {h.owner.name}</p>
          <p className="mt-6 max-w-[65ch] text-[16px] leading-relaxed text-ink">{h.description}</p>
          <h2 className="mt-8 text-[18px] font-bold">Fasilitas</h2>
          <ul className="mt-3 flex flex-wrap gap-2">{fac.map((f) => <li key={f} className="rounded-full bg-mist px-4 py-2 text-[14px] ring-1 ring-line">{FACILITIES[f]}</li>)}</ul>
          <h2 className="mt-8 text-[18px] font-bold">Standar kapasitas</h2>
          <p className="mt-2 max-w-[65ch] text-[15px] text-ink-2">
            {h.capacityVerified ? <><BadgeCheck size={17} className="mr-1 inline text-forest-3" />Kapasitas {h.capacity} tamu sudah diverifikasi petugas mutu{h.inspections[0] ? ` (inspeksi ${tanggal(h.inspections[0].date)})` : ""}.</> : "Kapasitas sedang menunggu verifikasi petugas mutu."}
            {" "}Untuk menjaga daya dukung desa, reservasi yang melebihi kapasitas tidak dapat dicatat.
          </p>
          <a href={`https://www.openstreetmap.org/?mlat=${h.lat}&mlon=${h.lng}#map=15/${h.lat}/${h.lng}`} target="_blank" rel="noreferrer" className="btn-ghost btn-sm mt-4">Buka lokasi di peta</a>
        </div>
        <aside className="lg:sticky lg:top-24 self-start rounded-[1.5rem] bg-white p-6 ring-1 ring-line shadow-xl shadow-forest/5">
          <p className="text-[13px] text-ink-3">Tarif per kamar per malam (formula v{cfg.version})</p>
          <ul className="mt-3 divide-y divide-line">
            {(["LOW", "NORMAL", "HIGH"] as const).map((k) => (
              <li key={k} className="flex items-baseline justify-between py-2.5"><span className="text-[14px] text-ink-2">Musim {SEASON_LABEL[k].toLowerCase()}</span><span className="text-[18px] font-extrabold text-forest">{rupiah(nightlyRate(h.roomClass, fac, k, cfg))}</span></li>
            ))}
          </ul>
          {upcoming.length > 0 && <p className="mt-2 text-[12.5px] text-ink-3">Musim berikutnya: {upcoming.map((s) => `${s.name} (${tanggal(s.startDate)})`).join("; ")}.</p>}
          <p className="mt-5 text-[14px] font-semibold">Pesan langsung ke pemilik</p>
          <a href={wa(h.owner.phone)} target="_blank" rel="noreferrer" className="btn-sun mt-2 w-full"><MessageCircle size={17} /> WhatsApp {h.owner.name.split(" ").slice(0, 2).join(" ")}</a>
          {agents.length > 0 && (<>
            <p className="mt-4 text-[14px] font-semibold">Atau lewat agen desa</p>
            {agents.map((a) => <a key={a.id} href={wa(a.phone)} target="_blank" rel="noreferrer" className="btn-ghost mt-2 w-full">{a.name}</a>)}
          </>)}
          <p className="mt-4 text-[12.5px] text-ink-3">Setelah reservasi dicatat, Anda menerima pesan berisi tautan cek keaslian reservasi.</p>
        </aside>
      </div>
    </main>
  );
}
