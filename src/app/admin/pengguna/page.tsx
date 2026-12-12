import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ROLES } from "@/lib/constants";
import { Badge } from "@/components/ui";
import { AdminHead, Flash } from "../ui";
import { createUserAction, toggleUserAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requirePage(["ADMIN"]);
  const sp = await searchParams;
  const [users, kecs] = await Promise.all([
    prisma.user.findMany({ include: { kecamatan: true, _count: { select: { homestays: true } } }, orderBy: [{ role: "asc" }, { name: "asc" }] }),
    prisma.kecamatan.findMany({ orderBy: { code: "asc" } }),
  ]);
  return (
    <div>
      <Flash ok={sp.ok} error={sp.error} />
      <AdminHead title="Pengguna" desc="Kontrol akses berbasis peran (N05). Pemilik dan agen hanya melihat data homestay miliknya / wilayah layanannya." />
      <section className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="card overflow-x-auto">
          <table className="tbl"><thead><tr><th>Nama</th><th>Peran</th><th>Kecamatan</th><th>Kontak</th><th>Status</th><th></th></tr></thead>
            <tbody>{users.map((u) => (
              <tr key={u.id}><td className="font-semibold">{u.name}{u.role === "OWNER" && <span className="block text-[12px] font-normal text-ink-3">{u._count.homestays} homestay</span>}</td>
                <td>{ROLES[u.role as keyof typeof ROLES]}{u.role === "FINANCE" && ` T${u.financeLevel}`}</td><td>{u.kecamatan?.name ?? "—"}</td>
                <td className="text-[12.5px]">{u.email}<span className="block text-ink-3">{u.phone}</span></td>
                <td>{u.active ? <Badge>Aktif</Badge> : <Badge tone="red">Nonaktif</Badge>}</td>
                <td><form action={toggleUserAction}><input type="hidden" name="id" value={u.id} /><button className="text-[13px] font-semibold text-forest-3 underline">{u.active ? "Nonaktifkan" : "Aktifkan"}</button></form></td></tr>
            ))}</tbody>
          </table>
        </div>
        <form action={createUserAction} className="card space-y-3 self-start p-5">
          <h2 className="font-bold">Tambah pengguna</h2>
          <input name="name" placeholder="Nama lengkap" className="field py-2" required />
          <input name="email" type="email" placeholder="Email" className="field py-2" required />
          <input name="phone" placeholder="No. HP (untuk OTP)" className="field py-2" required />
          <select name="role" className="field py-2">{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select name="kecamatanId" className="field py-2"><option value="">Kecamatan (wajib untuk pemilik/agen)</option>{kecs.map((k) => <option key={k.id} value={k.id}>{k.code} · {k.name}</option>)}</select>
          <select name="financeLevel" className="field py-2"><option value="1">Keuangan tingkat 1 (staf)</option><option value="2">Keuangan tingkat 2 (kepala)</option></select>
          <input name="password" type="text" placeholder="Kata sandi awal (default demo123)" className="field py-2" />
          <button className="btn-primary w-full">Tambah</button>
        </form>
      </section>
    </div>
  );
}
