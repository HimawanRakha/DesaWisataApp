import Link from "next/link";
import { BadgeCheck, MapPin, QrCode, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { activeTariff } from "@/lib/reservations";
import { nightlyRate } from "@/lib/tariff";
import { FACILITIES } from "@/lib/constants";
import { rupiah } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Portal({ searchParams }: { searchParams: Promise<{ k?: string; q?: string; tamu?: string }> }) {
  const sp = await searchParams;
  const [kecs, { cfg }] = await Promise.all([prisma.kecamatan.findMany({ orderBy: { code: "asc" } }), activeTariff()]);
  const guests = Number(sp.tamu || 0);
  const homestays = await prisma.homestay.findMany({
    where: {
      status: "ACTIVE",
      ...(sp.k ? { kecamatan: { code: sp.k } } : {}),
      ...(sp.q ? { OR: [{ name: { contains: sp.q } }, { village: { contains: sp.q } }, { description: { contains: sp.q } }] } : {}),
      ...(guests ? { capacity: { gte: guests } } : {}),
    },
    include: { kecamatan: true },
    orderBy: [{ capacityVerified: "desc" }, { name: "asc" }],
  });
  const total = await prisma.homestay.count({ where: { status: "ACTIVE" } });

  return (
    <main>
      <section className="relative isolate overflow-hidden">
        <img src="/img/p3.jpg" alt="Terasering sawah di desa wisata" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-forest/95 via-forest/70 to-forest/10" />
        <div className="mx-auto max-w-6xl px-5 pb-16 pt-20 sm:pb-24 sm:pt-28">
          <p className="max-w-xl text-[15px] font-medium text-moss-2">Menginap di rumah warga, dikelola koperasi desa</p>
          <h1 className="mt-3 max-w-2xl text-[42px] font-extrabold leading-[1.04] tracking-tight text-white sm:text-[60px]">
            Tidur di tepi sawah, bangun bersama desa.
          </h1>
          <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-white/85">
            {total} homestay di Imogiri, Pujut, dan Ubud dengan tarif terbuka dan kapasitas yang diperiksa petugas mutu.
          </p>
          <form action="/#homestay" className="mt-8 grid max-w-3xl gap-2 rounded-[1.5rem] bg-white p-2 shadow-2xl shadow-black/20 sm:grid-cols-[1.4fr_1fr_0.8fr_auto]">
            <label className="sr-only" htmlFor="q">Cari</label>
            <input id="q" name="q" defaultValue={sp.q} placeholder="Desa, nama homestay, atau kegiatan" className="rounded-2xl px-4 py-3 text-[15px] outline-none placeholder:text-ink-3 focus:bg-mist" />
            <label className="sr-only" htmlFor="k">Kecamatan</label>
            <select id="k" name="k" defaultValue={sp.k ?? ""} className="rounded-2xl px-4 py-3 text-[15px] outline-none focus:bg-mist">
              <option value="">Semua wilayah</option>
              {kecs.map((k) => <option key={k.id} value={k.code}>{k.name}, {k.province}</option>)}
            </select>
            <label className="sr-only" htmlFor="tamu">Jumlah tamu</label>
            <select id="tamu" name="tamu" defaultValue={sp.tamu ?? ""} className="rounded-2xl px-4 py-3 text-[15px] outline-none focus:bg-mist">
              <option value="">Tamu</option>{[1, 2, 3, 4, 5, 6, 8].map((n) => <option key={n} value={n}>{n} orang</option>)}
            </select>
            <button className="btn-sun">Cari homestay</button>
          </form>
        </div>
      </section>

      <section className="border-b border-line bg-mist">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-8 sm:grid-cols-3">
          {[
            { i: BadgeCheck, t: "Kapasitas diperiksa", d: "Petugas mutu menginspeksi homestay. Tamu tidak ditempatkan melebihi kapasitas terdaftar." },
            { i: Users, t: "Uang sampai ke warga", d: "Pemilik dibayar koperasi paling lambat 5 hari kerja setelah Anda check-out." },
            { i: QrCode, t: "Reservasi bisa dicek", d: "Setiap reservasi resmi punya kode QR. Pindai untuk memastikan pesanan Anda tercatat." },
          ].map((x) => (
            <div key={x.t} className="flex gap-3">
              <x.i size={22} className="mt-0.5 shrink-0 text-forest-3" />
              <div><p className="font-bold text-ink">{x.t}</p><p className="mt-0.5 text-[14px] text-ink-2">{x.d}</p></div>
            </div>
          ))}
        </div>
      </section>

      <section id="homestay" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-[28px] font-extrabold tracking-tight text-forest">{sp.k ? `Homestay di ${kecs.find((k) => k.code === sp.k)?.name}` : "Pilihan homestay"}</h2>
          <div className="flex flex-wrap gap-2">
            <Link href="/#homestay" className={`chip px-3.5 py-2 text-[13px] ${!sp.k ? "bg-forest text-white" : "bg-white ring-1 ring-line"}`}>Semua</Link>
            {kecs.map((k) => <Link key={k.id} href={`/?k=${k.code}#homestay`} className={`chip px-3.5 py-2 text-[13px] ${sp.k === k.code ? "bg-forest text-white" : "bg-white ring-1 ring-line"}`}>{k.name}</Link>)}
          </div>
        </div>
        {homestays.length === 0 && <p className="mt-8 rounded-2xl bg-mist p-8 text-center text-ink-2">Tidak ada homestay yang cocok. Coba kurangi jumlah tamu atau pilih wilayah lain.</p>}
        <div className="mt-6 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {homestays.map((h) => {
            const fac = JSON.parse(h.facilities) as string[];
            return (
              <Link key={h.id} href={`/homestay/${h.id}`} className="group">
                <div className="relative overflow-hidden rounded-[1.5rem]">
                  <img src={h.photoUrl || "/img/p3.jpg"} alt={h.name} className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                  {h.capacityVerified && <span className="absolute left-3 top-3 chip bg-white/95 text-forest"><BadgeCheck size={14} /> Kapasitas terverifikasi</span>}
                </div>
                <div className="mt-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[17px] font-bold text-ink">{h.name}</p>
                    <p className="flex items-center gap-1 text-[13.5px] text-ink-2"><MapPin size={14} /> {h.village.replace("Desa ", "")}, {h.kecamatan.name}</p>
                    <p className="mt-0.5 text-[13px] text-ink-3">Maks {h.capacity} tamu · {fac.slice(0, 3).map((f) => FACILITIES[f]).join(", ")}</p>
                  </div>
                  <p className="shrink-0 text-right"><span className="block text-[17px] font-extrabold text-forest">{rupiah(nightlyRate(h.roomClass, fac, "NORMAL", cfg))}</span><span className="text-[12px] text-ink-3">per kamar/malam</span></p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </main>
  );
}
