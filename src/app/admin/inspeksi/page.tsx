import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CHECKLIST } from "@/lib/constants";
import { Badge } from "@/components/ui";
import { tanggal } from "@/lib/format";
import { AdminHead, Flash } from "../ui";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requirePage(["ADMIN", "INSPECTOR"]);
  const sp = await searchParams;
  const d90 = new Date(Date.now() - 90 * 86_400_000);
  const [ins, homestays, over] = await Promise.all([
    prisma.inspection.findMany({ include: { homestay: { include: { kecamatan: true } }, inspector: true }, orderBy: { date: "desc" }, take: 60 }),
    prisma.homestay.findMany({ where: { status: "ACTIVE" }, include: { inspections: { orderBy: { date: "desc" }, take: 1 }, kecamatan: true }, orderBy: { name: "asc" } }),
    prisma.reservation.findMany({ where: { checkedInAt: { gte: d90 }, actualGuestCount: { not: null } }, include: { homestay: true }, orderBy: { checkedInAt: "desc" } }),
  ]);
  const overRows = over.filter((r) => (r.actualGuestCount ?? 0) > r.homestay.capacity);
  const due = homestays.filter((h) => !h.inspections[0] || h.inspections[0].date < d90 || !h.capacityVerified);
  return (
    <div>
      <Flash ok={sp.ok} error={sp.error} />
      <AdminHead title="Inspeksi mutu & kapasitas" desc="Checklist digital dengan geotag (F08). Pelapor dan pemverifikasi dipisah: data kepatuhan tidak diisi sendiri oleh pemilik." />
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-bold">Perlu diinspeksi ({due.length})</h2>
          <p className="text-[13px] text-ink-3">Belum pernah, lebih dari 90 hari, atau kapasitas belum terverifikasi.</p>
          <ul className="mt-3 divide-y divide-line">{due.map((h) => (
            <li key={h.id} className="flex items-center justify-between gap-2 py-2.5 text-[13.5px]">
              <span><span className="font-semibold">{h.name}</span><span className="block text-[12px] text-ink-3">{h.kecamatan.name} · {h.inspections[0] ? `terakhir ${tanggal(h.inspections[0].date)}` : "belum pernah"}</span></span>
              <Link href={`/admin/inspeksi/baru?homestay=${h.id}`} className="btn-primary btn-sm">Mulai inspeksi</Link>
            </li>))}</ul>
        </div>
        <div className="card p-5">
          <h2 className="font-bold">Tamu melebihi kapasitas — 90 hari ({overRows.length})</h2>
          <p className="text-[13px] text-ink-3">Terdeteksi otomatis saat check-in dengan jumlah tamu aktual.</p>
          <ul className="mt-3 divide-y divide-line">{overRows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-2 py-2.5 text-[13.5px]">
              <span><span className="font-semibold">{r.homestay.name}</span><span className="block text-[12px] text-ink-3">{r.code} · {tanggal(r.checkIn)} · {r.guestName}</span></span>
              <span className="font-bold text-red-700">{r.actualGuestCount}/{r.homestay.capacity}</span>
            </li>))}
            {overRows.length === 0 && <li className="py-4 text-[13.5px] text-ink-3">Tidak ada.</li>}</ul>
        </div>
      </section>
      <h2 className="mb-2 mt-8 font-bold">Riwayat inspeksi</h2>
      <div className="card overflow-x-auto">
        <table className="tbl"><thead><tr><th>Tanggal</th><th>Homestay</th><th>Petugas</th><th>Tamu teramati</th><th>Skor</th><th>Temuan</th><th>Hasil</th></tr></thead>
          <tbody>{ins.map((i) => { const c = JSON.parse(i.checklist) as { key: string; ok: boolean }[]; const fails = c.filter((x) => !x.ok).map((x) => CHECKLIST.find((k) => k.key === x.key)?.label);
            return <tr key={i.id}><td>{tanggal(i.date)}</td><td>{i.homestay.name}<span className="block text-[12px] text-ink-3">{i.homestay.kecamatan.name}</span></td><td>{i.inspector.name}</td><td>{i.observedGuests}/{i.homestay.capacity}</td><td>{i.score}</td><td className="max-w-xs text-[12.5px] text-ink-2">{fails.length ? fails.join("; ") : "—"}{i.notes && <span className="block text-ink-3">{i.notes}</span>}</td><td>{i.compliant ? <Badge>Patuh</Badge> : <Badge tone="red">Tidak patuh</Badge>}</td></tr>; })}</tbody>
        </table>
      </div>
    </div>
  );
}
