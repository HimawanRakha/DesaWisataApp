import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Badge } from "@/components/ui";
import { tanggalJam } from "@/lib/format";
import { AdminHead } from "../ui";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ a?: string }> }) {
  await requirePage(["ADMIN", "FINANCE"]);
  const sp = await searchParams;
  const rows = await prisma.auditLog.findMany({ where: sp.a ? { action: { startsWith: sp.a } } : {}, include: { actor: true }, orderBy: { createdAt: "desc" }, take: 150 });
  const groups = ["reservation", "payout", "bank", "tariff", "inspection", "homestay", "capacity", "user", "auth"];
  return (
    <div>
      <AdminHead title="Jejak audit" desc="Log append-only (N06): setiap perubahan tercatat pelaku, waktu, perangkat, dan apakah dibuat tanpa sinyal. Aplikasi tidak menyediakan fungsi ubah/hapus log." />
      <div className="mb-4 flex flex-wrap gap-2">
        <a href="?" className={`chip px-3 py-1.5 ${!sp.a ? "bg-forest text-white" : "bg-white ring-1 ring-line"}`}>Semua</a>
        {groups.map((g) => <a key={g} href={`?a=${g}`} className={`chip px-3 py-1.5 ${sp.a === g ? "bg-forest text-white" : "bg-white ring-1 ring-line"}`}>{g}</a>)}
      </div>
      <div className="card overflow-x-auto">
        <table className="tbl"><thead><tr><th>Waktu</th><th>Pelaku</th><th>Aksi</th><th>Entitas</th><th>Perangkat</th><th>Sumber</th><th>Data</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}><td className="whitespace-nowrap">{tanggalJam(r.createdAt)}</td><td>{r.actor?.name ?? "Sistem"}</td><td className="font-mono text-[12px]">{r.action}</td><td className="text-[12px]">{r.entity}<span className="block text-ink-3 font-mono">{r.entityId.slice(0, 10)}</span></td><td className="font-mono text-[12px]">{r.deviceId ?? "—"}</td><td>{r.source === "OFFLINE_SYNC" ? <Badge tone="amber">Offline</Badge> : <Badge tone="slate">Online</Badge>}</td><td className="max-w-xs truncate font-mono text-[11.5px] text-ink-3" title={r.data ?? ""}>{r.data}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}
