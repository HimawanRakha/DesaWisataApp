import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminHead, Flash } from "../../ui";
import HomestayForm from "../HomestayForm";
import { photoList } from "@/lib/photos";
import { setHomestayStatus } from "../../actions";
import { StatusBadge } from "@/components/ui";
import { rupiah, tanggal } from "@/lib/format";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const s = await requirePage(["ADMIN", "INSPECTOR"]);
  const { id } = await params;
  const sp = await searchParams;
  const h = await prisma.homestay.findUnique({ where: { id }, include: { reservations: { orderBy: { checkIn: "desc" }, take: 8 } } });
  if (!h) notFound();
  const [owners, kecs] = await Promise.all([
    prisma.user.findMany({ where: { role: "OWNER" }, select: { id: true, name: true, kecamatanId: true }, orderBy: { name: "asc" } }),
    prisma.kecamatan.findMany({ orderBy: { code: "asc" } }),
  ]);
  return (
    <div className="max-w-4xl">
      <Flash ok={sp.ok} error={sp.error} />
      <AdminHead title={h.name} desc={`${h.code} · versi data ${h.version}`}>
        <Link href={`/homestay/${h.id}`} className="btn-ghost btn-sm">Lihat di portal</Link>
        {s.role === "ADMIN" && (
          <form action={setHomestayStatus}>
            <input type="hidden" name="id" value={h.id} />
            <input type="hidden" name="status" value={h.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE"} />
            <button className={h.status === "ACTIVE" ? "btn-danger btn-sm" : "btn-primary btn-sm"}>{h.status === "ACTIVE" ? "Bekukan" : "Aktifkan kembali"}</button>
          </form>
        )}
      </AdminHead>
      {s.role === "ADMIN" ? <HomestayForm h={h} owners={owners} kecs={kecs} photos={photoList()} /> : <p className="card p-5 text-[14px]">Hanya pengurus yang dapat mengubah data homestay.</p>}
      <h2 className="mb-2 mt-8 font-bold">Reservasi terbaru</h2>
      <div className="card overflow-x-auto">
        <table className="tbl"><thead><tr><th>Kode</th><th>Tamu</th><th>Tanggal</th><th>Tamu</th><th>Total</th><th>Status</th></tr></thead>
          <tbody>{h.reservations.map((r) => <tr key={r.id}><td>{r.code}</td><td>{r.guestName}</td><td>{tanggal(r.checkIn)}–{tanggal(r.checkOut)}</td><td>{r.guestCount}{r.actualGuestCount != null && ` (aktual ${r.actualGuestCount})`}</td><td>{rupiah(r.totalAmount)}</td><td><StatusBadge status={r.status} /></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
