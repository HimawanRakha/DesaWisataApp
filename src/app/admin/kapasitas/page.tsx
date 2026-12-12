import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { startOfDay, tanggalPendek } from "@/lib/format";
import { AdminHead } from "../ui";

export const dynamic = "force-dynamic";

export default async function Page() {
  await requirePage(["ADMIN", "INSPECTOR"]);
  const kecs = await prisma.kecamatan.findMany({ orderBy: { code: "asc" }, include: { homestays: { where: { status: "ACTIVE" }, select: { capacity: true } } } });
  const start = startOfDay(new Date());
  const days = Array.from({ length: 21 }, (_, i) => new Date(start.getTime() + i * 86_400_000));
  const end = days[days.length - 1];
  const res = await prisma.reservation.findMany({
    where: { status: { in: ["CONFIRMED", "CHECKED_IN", "PENDING_OTP"] }, checkIn: { lte: end }, checkOut: { gt: start } },
    select: { checkIn: true, checkOut: true, guestCount: true, actualGuestCount: true, homestay: { select: { kecamatanId: true } } },
  });
  return (
    <div>
      <AdminHead title="Daya dukung desa" desc="Jumlah tamu menginap per malam dibanding batas daya dukung kecamatan, 3 minggu ke depan. Sistem memberi peringatan saat reservasi baru membuat batas terlampaui." />
      <div className="space-y-4">
        {kecs.map((k) => {
          const series = days.map((d) => ({ d, n: res.filter((r) => r.homestay.kecamatanId === k.id && r.checkIn <= d && r.checkOut > d).reduce((s, r) => s + (r.actualGuestCount ?? r.guestCount), 0) }));
          const max = Math.max(k.dailyGuestCapacity, ...series.map((x) => x.n));
          const reg = k.homestays.reduce((s, h) => s + h.capacity, 0);
          return (
            <section key={k.id} className="card p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-bold">{k.code} · Kec. {k.name}, {k.province}</h2>
                <p className="text-[13px] text-ink-2">Batas daya dukung <b>{k.dailyGuestCapacity}</b> tamu/malam · kapasitas homestay terdaftar {reg}</p>
              </div>
              <div className="relative mt-4 flex h-36 items-end gap-1.5" role="img" aria-label={`Grafik okupansi ${k.name}`}>
                <div className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-sun" style={{ bottom: `${(k.dailyGuestCapacity / max) * 100}%` }}>
                  <span className="absolute -top-5 right-0 text-[11px] font-semibold text-sun-2">batas {k.dailyGuestCapacity}</span>
                </div>
                {series.map((x) => (
                  <div key={x.d.toISOString()} className="group relative flex-1">
                    <div className={`rounded-t-md ${x.n > k.dailyGuestCapacity ? "bg-sun" : x.n > k.dailyGuestCapacity * 0.8 ? "bg-forest-3" : "bg-forest"}`} style={{ height: `${Math.max(2, (x.n / max) * 144)}px` }} title={`${tanggalPendek(x.d)}: ${x.n} tamu`} />
                  </div>
                ))}
              </div>
              <div className="mt-1 flex gap-1.5 text-[10.5px] text-ink-3">{series.map((x, i) => <span key={i} className="flex-1 text-center">{i % 3 === 0 ? tanggalPendek(x.d) : ""}</span>)}</div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
