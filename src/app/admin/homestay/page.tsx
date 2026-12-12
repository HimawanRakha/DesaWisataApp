import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ROOM_CLASSES } from "@/lib/constants";
import { Badge } from "@/components/ui";
import { tanggal } from "@/lib/format";
import { AdminHead, Flash } from "../ui";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; k?: string; q?: string }> }) {
  const s = await requirePage(["ADMIN", "INSPECTOR"]);
  const sp = await searchParams;
  const kecs = await prisma.kecamatan.findMany({ orderBy: { code: "asc" } });
  const rows = await prisma.homestay.findMany({
    where: { ...(sp.k ? { kecamatanId: sp.k } : {}), ...(sp.q ? { name: { contains: sp.q } } : {}) },
    include: { owner: true, kecamatan: true, inspections: { orderBy: { date: "desc" }, take: 1 }, _count: { select: { reservations: true } } },
    orderBy: [{ kecamatan: { code: "asc" } }, { name: "asc" }],
  });
  return (
    <div>
      <Flash ok={sp.ok} error={sp.error} />
      <AdminHead title="Homestay" desc="Registrasi homestay, pemilik, lokasi, dan kapasitas terdaftar (F01). Kapasitas dianggap terverifikasi setelah inspeksi lapangan.">
        {s.role === "ADMIN" && <Link href="/admin/homestay/baru" className="btn-sun btn-sm">Daftarkan homestay</Link>}
      </AdminHead>
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} placeholder="Cari nama homestay" className="field max-w-xs py-2" />
        <select name="k" defaultValue={sp.k ?? ""} className="field max-w-[220px] py-2"><option value="">Semua kecamatan</option>{kecs.map((k) => <option key={k.id} value={k.id}>{k.code} · {k.name}</option>)}</select>
        <button className="btn-ghost btn-sm">Terapkan</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>Homestay</th><th>Pemilik</th><th>Kecamatan</th><th>Kamar / kapasitas</th><th>Kelas</th><th>Inspeksi terakhir</th><th>Reservasi</th><th></th></tr></thead>
          <tbody>
            {rows.map((h) => (
              <tr key={h.id}>
                <td><div className="flex items-center gap-3"><img src={h.photoUrl || "/img/p3.jpg"} alt="" className="h-10 w-10 rounded-lg object-cover" /><div><p className="font-semibold">{h.name}</p><p className="text-[12px] text-ink-3">{h.code} · {h.village}</p></div></div></td>
                <td>{h.owner.name}<span className="block text-[12px] text-ink-3">{h.owner.phone}</span></td>
                <td>{h.kecamatan.code} · {h.kecamatan.name}</td>
                <td>{h.rooms} kamar · {h.capacity} tamu <span className="block">{h.capacityVerified ? <Badge>Terverifikasi</Badge> : <Badge tone="amber">Belum diverifikasi</Badge>}</span></td>
                <td>{ROOM_CLASSES[h.roomClass as keyof typeof ROOM_CLASSES]}</td>
                <td>{h.inspections[0] ? <><span className={h.inspections[0].compliant ? "text-forest font-semibold" : "text-red-700 font-semibold"}>{h.inspections[0].compliant ? "Patuh" : "Tidak patuh"}</span><span className="block text-[12px] text-ink-3">{tanggal(h.inspections[0].date)}</span></> : <span className="text-ink-3">—</span>}</td>
                <td>{h._count.reservations}{h.status !== "ACTIVE" && <Badge tone="red">Dibekukan</Badge>}</td>
                <td className="whitespace-nowrap"><Link className="font-semibold text-forest-3 underline" href={`/admin/homestay/${h.id}`}>{s.role === "ADMIN" ? "Ubah" : "Lihat"}</Link> · <Link className="font-semibold text-forest-3 underline" href={`/admin/inspeksi/baru?homestay=${h.id}`}>Inspeksi</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
