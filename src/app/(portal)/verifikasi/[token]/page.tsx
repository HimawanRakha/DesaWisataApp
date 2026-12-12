import Link from "next/link";
import { BadgeCheck, XCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { maskName, tanggal } from "@/lib/format";
import { RES_STATUS } from "@/lib/constants";

export const dynamic = "force-dynamic";

/** F09 / F12 — verifikasi QR. Data tamu diminimalkan (UU PDP): nama disamarkan, tanpa nomor HP & nominal. */
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const r = await prisma.reservation.findUnique({
    where: { qrToken: token },
    include: { homestay: { include: { kecamatan: true, owner: true, inspections: { orderBy: { date: "desc" }, take: 1, include: { inspector: true } } } }, agent: true },
  });
  if (!r) return (
    <main className="mx-auto max-w-xl px-5 pt-16 text-center">
      <XCircle size={56} className="mx-auto text-red-600" />
      <h1 className="mt-4 text-[28px] font-extrabold text-ink">Reservasi tidak ditemukan</h1>
      <p className="mt-2 text-ink-2">Kode QR ini tidak terdaftar di koperasi DesaWisata. Jangan melakukan pembayaran sebelum memastikan ke pengelola resmi.</p>
      <Link href="/verifikasi" className="btn-primary mt-6">Cek kode lain</Link>
    </main>
  );
  const ok = r.status !== "CANCELLED";
  const ins = r.homestay.inspections[0];
  return (
    <main className="mx-auto max-w-xl px-5 pt-12">
      <div className={`rounded-[1.5rem] p-6 ${ok ? "bg-forest text-white" : "bg-red-50 text-red-800"}`}>
        {ok ? <BadgeCheck size={44} /> : <XCircle size={44} />}
        <h1 className="mt-3 text-[28px] font-extrabold leading-tight">{ok ? "Reservasi resmi tercatat" : "Reservasi sudah dibatalkan"}</h1>
        <p className={`mt-1 ${ok ? "text-white/80" : ""}`}>Kode {r.code} · status: {RES_STATUS[r.status]?.label}</p>
      </div>
      <dl className="mt-5 divide-y divide-line rounded-[1.5rem] ring-1 ring-line">
        {[
          ["Tamu", maskName(r.guestName)],
          ["Homestay", `${r.homestay.name} (${r.homestay.code})`],
          ["Lokasi", `${r.homestay.village}, Kec. ${r.homestay.kecamatan.name}`],
          ["Menginap", `${tanggal(r.checkIn)} – ${tanggal(r.checkOut)} · ${r.nights} malam`],
          ["Jumlah tamu", `${r.guestCount} orang (kapasitas terdaftar ${r.homestay.capacity})`],
          ["Pengelola", r.homestay.owner.name],
          ["Dicatat oleh", r.agent ? `Agen ${r.agent.name}${r.assisted ? " (mode terbantu, dikonfirmasi pemilik)" : ""}` : "Pemilik homestay"],
          ["Inspeksi terakhir", ins ? `${tanggal(ins.date)} oleh ${ins.inspector.name} — ${ins.compliant ? "patuh" : "perlu perbaikan"}` : "Belum ada"],
        ].map(([k, v]) => (
          <div key={k} className="grid grid-cols-[130px_1fr] gap-3 px-5 py-3 text-[14.5px]"><dt className="text-ink-3">{k}</dt><dd className="font-medium text-ink">{v}</dd></div>
        ))}
      </dl>
      <p className="mt-4 text-[13px] text-ink-3">Untuk melindungi data pribadi, nama tamu disamarkan dan nomor HP serta nominal tidak ditampilkan.</p>
    </main>
  );
}
