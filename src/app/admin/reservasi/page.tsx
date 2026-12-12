import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { RES_STATUS } from "@/lib/constants";
import { Badge, StatusBadge } from "@/components/ui";
import { rupiah, tanggal } from "@/lib/format";
import { AdminHead } from "../ui";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; k?: string; q?: string; src?: string }> }) {
  await requirePage(["ADMIN", "FINANCE", "INSPECTOR"]);
  const sp = await searchParams;
  const kecs = await prisma.kecamatan.findMany({ orderBy: { code: "asc" } });
  const rows = await prisma.reservation.findMany({
    where: {
      ...(sp.status ? { status: sp.status } : {}),
      ...(sp.src ? { source: sp.src } : {}),
      ...(sp.k ? { homestay: { kecamatanId: sp.k } } : {}),
      ...(sp.q ? { OR: [{ guestName: { contains: sp.q } }, { code: { contains: sp.q } }] } : {}),
    },
    include: { homestay: { include: { kecamatan: true } }, agent: true, createdBy: true },
    orderBy: { checkIn: "desc" },
    take: 200,
  });
  return (
    <div>
      <AdminHead title="Reservasi" desc="Satu sumber kebenaran untuk seluruh reservasi dan realisasi kunjungan (F02, F05). Kolom sumber menunjukkan catatan yang dibuat tanpa sinyal lalu tersinkron." />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} placeholder="Nama tamu / kode" className="field max-w-xs py-2" />
        <select name="status" defaultValue={sp.status ?? ""} className="field max-w-[200px] py-2"><option value="">Semua status</option>{Object.entries(RES_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        <select name="k" defaultValue={sp.k ?? ""} className="field max-w-[200px] py-2"><option value="">Semua kecamatan</option>{kecs.map((k) => <option key={k.id} value={k.id}>{k.code} · {k.name}</option>)}</select>
        <select name="src" defaultValue={sp.src ?? ""} className="field max-w-[200px] py-2"><option value="">Semua sumber</option><option value="ONLINE">Online</option><option value="OFFLINE_SYNC">Offline → tersinkron</option></select>
        <button className="btn-ghost btn-sm">Terapkan</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>Kode</th><th>Tamu</th><th>Homestay</th><th>Menginap</th><th>Tamu (rencana/aktual)</th><th>Kanal</th><th>Total</th><th>Status</th><th>Sumber</th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const over = (r.actualGuestCount ?? 0) > r.homestay.capacity;
              return (
                <tr key={r.id}>
                  <td className="font-mono text-[12px]">{r.code}</td>
                  <td>{r.guestName}</td>
                  <td>{r.homestay.name}<span className="block text-[12px] text-ink-3">{r.homestay.kecamatan.name}</span></td>
                  <td className="whitespace-nowrap">{tanggal(r.checkIn)}<span className="block text-[12px] text-ink-3">{r.nights} malam</span></td>
                  <td className={over ? "font-semibold text-red-700" : ""}>{r.guestCount} / {r.actualGuestCount ?? "—"}{over && <span className="block text-[11.5px]">melebihi kapasitas {r.homestay.capacity}</span>}</td>
                  <td>{r.channel === "AGENT" ? <>Agen<span className="block text-[12px] text-ink-3">{r.agent?.name}{r.assisted ? " · terbantu" : ""}</span></> : "Langsung"}</td>
                  <td>{rupiah(r.totalAmount)}</td>
                  <td><StatusBadge status={r.status} />{r.conflict && <span className="mt-1 block text-[11.5px] text-sun-2">konflik ditangani</span>}</td>
                  <td>{r.source === "OFFLINE_SYNC" ? <Badge tone="amber">Offline</Badge> : <Badge tone="slate">Online</Badge>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[12.5px] text-ink-3">Menampilkan maksimal 200 baris terbaru.</p>
    </div>
  );
}
