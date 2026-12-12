import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { rupiah, startOfDay, tanggal } from "@/lib/format";
import AutoRefresh from "./AutoRefresh";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Status pesanan", robots: { index: false }, referrer: "no-referrer" };

const STEPS = ["Pesanan terkirim ke agen", "Agen menerima pesanan", "Pemilik homestay menyetujui"];
const TITLES = ["", "Menunggu jawaban agen", "Menunggu persetujuan pemilik", "Reservasi dikonfirmasi"];

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const b = await prisma.bookingRequest.findUnique({ where: { token }, include: { homestay: true, agent: true, reservation: true } });
  if (!b) notFound();
  const r = b.reservation;
  const done = !r ? 1 : r.status === "PENDING_OTP" ? 2 : 3; // jumlah langkah yang sudah selesai
  const failure =
    b.status === "REJECTED" ? { title: "Pesanan belum bisa diterima", reason: b.rejectReason }
    : r?.status === "CANCELLED" ? { title: "Reservasi dibatalkan", reason: r.cancelReason }
    : b.status === "NEW" && b.checkIn < startOfDay(new Date()) ? { title: "Pesanan kedaluwarsa", reason: "Tanggal datang sudah lewat sebelum agen menjawab." }
    : null;
  const rows = [
    ["Homestay", b.homestay.name],
    ["Pemesan", b.guestName],
    ["Menginap", `${tanggal(r?.checkIn ?? b.checkIn)} – ${tanggal(r?.checkOut ?? b.checkOut)}`],
    ["Tamu", `${r?.guestCount ?? b.guestCount} orang, ${r?.rooms ?? b.rooms} kamar`],
    [r ? "Total" : "Perkiraan total", rupiah(r?.totalAmount ?? b.estimatedTotal)],
    ["Agen", b.agent.name],
  ];
  return (
    <main className="mx-auto max-w-xl px-5 pt-12">
      {!failure && done < 3 && <AutoRefresh />}
      <div className={`rounded-[1.5rem] p-6 ${failure ? "bg-red-50 text-red-800" : "bg-forest text-white"}`}>
        <p className={`text-[14px] ${failure ? "" : "text-white/80"}`}>Pesanan {b.code}</p>
        <h1 className="mt-1 text-[28px] font-extrabold leading-tight">{failure?.title ?? TITLES[done]}</h1>
        {failure?.reason && <p className="mt-2">Alasan: {failure.reason}</p>}
        {!failure && done === 3 && <p className="mt-2 text-white/85">Kode reservasi Anda <b className="text-white">{r!.code}</b>.</p>}
      </div>
      {!failure && (
        <ol className="mt-5 space-y-3">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-3 text-[15px]">
              <span className={`grid h-8 w-8 place-items-center rounded-full text-[13px] font-bold ${i < done ? "bg-forest text-white" : "bg-mist text-ink-3 ring-1 ring-line"}`}>{i + 1}</span>
              <span className={i < done ? "font-semibold text-ink" : "text-ink-3"}>{s}<span className="sr-only">{i < done ? " (selesai)" : " (belum)"}</span></span>
            </li>
          ))}
        </ol>
      )}
      <dl className="mt-6 divide-y divide-line rounded-[1.5rem] ring-1 ring-line">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[130px_1fr] gap-3 px-5 py-3 text-[14.5px]"><dt className="text-ink-3">{k}</dt><dd className="font-medium text-ink">{v}</dd></div>
        ))}
      </dl>
      <div className="mt-5 flex flex-wrap gap-2">
        {!failure && done === 3 && <Link href={`/verifikasi/${r!.qrToken}`} className="btn-primary">Lihat bukti reservasi</Link>}
        {failure && <Link href="/#homestay" className="btn-primary">Cari homestay lain</Link>}
        <a href={`https://wa.me/${b.agent.phone.replace(/^0/, "62")}?text=${encodeURIComponent(`Halo, saya ingin menanyakan pesanan ${b.code}.`)}`} target="_blank" rel="noreferrer" className="btn-ghost"><MessageCircle size={17} /> Hubungi agen</a>
      </div>
      {!failure && done < 3 && <p className="mt-4 text-[13px] text-ink-3">Simpan tautan halaman ini. Status diperbarui otomatis.</p>}
    </main>
  );
}
