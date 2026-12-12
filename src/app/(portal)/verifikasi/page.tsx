import { redirect } from "next/navigation";
import { QrCode } from "lucide-react";
import { prisma } from "@/lib/db";

export default async function Page({ searchParams }: { searchParams: Promise<{ kode?: string; gagal?: string }> }) {
  const sp = await searchParams;
  if (sp.kode) {
    const k = sp.kode.trim();
    const r = await prisma.reservation.findFirst({ where: { OR: [{ code: k.toUpperCase() }, { qrToken: k.toLowerCase() }] } });
    if (r) redirect(`/verifikasi/${r.qrToken}`);
  }
  return (
    <main className="mx-auto max-w-xl px-5 pt-16">
      <QrCode size={40} className="text-forest-3" />
      <h1 className="mt-4 text-[34px] font-extrabold leading-tight tracking-tight text-forest">Cek keaslian reservasi</h1>
      <p className="mt-2 text-[16px] text-ink-2">Pindai kode QR di kartu reservasi dengan kamera HP, atau masukkan kode reservasi (contoh: DW-2612-ABCD).</p>
      <form className="mt-6 flex gap-2">
        <label className="sr-only" htmlFor="kode">Kode reservasi</label>
        <input id="kode" name="kode" defaultValue={sp.kode} placeholder="DW-…" className="field uppercase" required />
        <button className="btn-primary shrink-0">Cek</button>
      </form>
      {sp.kode && <p role="alert" className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-[14px] text-red-700">Kode {sp.kode} tidak terdaftar di koperasi. Periksa penulisan kode, atau hubungi pengelola homestay.</p>}
    </main>
  );
}
