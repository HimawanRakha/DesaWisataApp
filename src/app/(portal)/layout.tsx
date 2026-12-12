import Link from "next/link";
import { Logo } from "@/components/ui";

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-white">
      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
          <Link href="/" aria-label="Beranda portal"><Logo /></Link>
          <nav className="flex items-center gap-1 text-[14px] font-medium">
            <Link href="/#homestay" className="hidden rounded-full px-3 py-2 text-ink-2 hover:bg-mist sm:block">Homestay</Link>
            <Link href="/verifikasi" className="rounded-full px-3 py-2 text-ink-2 hover:bg-mist">Cek reservasi</Link>
            <Link href="/masuk" className="btn-primary btn-sm ml-1">Masuk pengelola</Link>
          </nav>
        </div>
      </header>
      {children}
      <footer className="mt-20 bg-forest text-white/80">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 text-[13.5px] sm:grid-cols-3">
          <div><Logo light /><p className="mt-3 max-w-xs">Koperasi DesaWisata mengelola 2.400 homestay. Uji coba digital di Imogiri (DIY), Pujut (Lombok), dan Ubud (Bali).</p></div>
          <div><p className="font-semibold text-white">Untuk wisatawan</p><p className="mt-2">Pilih homestay dan isi formulir; pesanan langsung masuk ke agen desa. Setiap reservasi resmi punya kode QR yang bisa Anda cek di halaman Cek reservasi.</p></div>
          <div><p className="font-semibold text-white">Data pribadi</p><p className="mt-2">Data tamu disimpan seperlunya sesuai UU No. 27/2022 tentang Pelindungan Data Pribadi, di pusat data di Indonesia.</p></div>
        </div>
      </footer>
    </div>
  );
}
