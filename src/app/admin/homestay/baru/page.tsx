import { photoList } from "@/lib/photos";
import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminHead, Flash } from "../../ui";
import HomestayForm from "../HomestayForm";


export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requirePage(["ADMIN"]);
  const sp = await searchParams;
  const [owners, kecs] = await Promise.all([
    prisma.user.findMany({ where: { role: "OWNER", active: true }, select: { id: true, name: true, kecamatanId: true }, orderBy: { name: "asc" } }),
    prisma.kecamatan.findMany({ orderBy: { code: "asc" } }),
  ]);
  return (
    <div className="max-w-4xl">
      <Flash error={sp.error} />
      <AdminHead title="Daftarkan homestay" desc="Pastikan pemilik sudah punya akun (menu Pengguna). Kapasitas wajib diverifikasi lewat inspeksi." />
      <HomestayForm owners={owners} kecs={kecs} photos={photoList()} />
    </div>
  );
}
