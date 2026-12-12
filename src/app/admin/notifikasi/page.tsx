import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Badge } from "@/components/ui";
import { tanggalJam } from "@/lib/format";
import { AdminHead } from "../ui";

export const dynamic = "force-dynamic";

export default async function Page() {
  await requirePage(["ADMIN", "FINANCE", "INSPECTOR"]);
  const rows = await prisma.notification.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <div>
      <AdminHead title="SMS & WhatsApp" desc="Kotak keluar gateway SMS/WA (F10): OTP mode terbantu, konfirmasi tamu, dan kabar pembayaran. Pada demo ini gateway disimulasikan — pesan dicatat di sini, tidak dikirim ke operator." />
      <ul className="space-y-2">
        {rows.map((n) => (
          <li key={n.id} className="card flex gap-4 p-4">
            <Badge tone={n.channel === "SMS" ? "blue" : "green"}>{n.channel}</Badge>
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] text-ink-3">Ke {n.to} · {tanggalJam(n.createdAt)}</p>
              <p className="mt-0.5 text-[14px] text-ink">{n.message}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
