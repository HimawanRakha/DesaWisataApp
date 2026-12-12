import { RES_STATUS, PAYOUT_STATUS } from "@/lib/constants";

const tones: Record<string, string> = {
  green: "bg-moss text-forest",
  amber: "bg-sun-soft text-sun-2",
  blue: "bg-sky-100 text-sky-800",
  slate: "bg-slate-100 text-slate-600",
  red: "bg-red-50 text-red-700",
};

export function Badge({ tone = "green", children }: { tone?: string; children: React.ReactNode }) {
  return <span className={`chip ${tones[tone] ?? tones.green}`}>{children}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  const s = RES_STATUS[status] ?? { label: status, tone: "slate" };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export function PayoutBadge({ status }: { status: string }) {
  const s = PAYOUT_STATUS[status] ?? { label: status, step: 0 };
  return <Badge tone={status === "PAID" ? "green" : status === "PENDING" ? "amber" : "blue"}>{s.label}</Badge>;
}

export function Logo({ light = false, size = 32 }: { light?: boolean; size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <img src="/icon.svg" alt="" width={size} height={size} className="rounded-[10px]" />
      <span className={`text-[17px] font-extrabold tracking-tight ${light ? "text-white" : "text-forest"}`}>
        DesaWisata<span className={light ? "text-moss-2 font-semibold" : "text-ink-3 font-semibold"}> Digital</span>
      </span>
    </span>
  );
}

export function HomestayPhoto({ src, alt, className = "" }: { src?: string | null; alt: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src || "/img/p3.jpg"} alt={alt} className={`object-cover bg-moss ${className}`} loading="lazy" />
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="card px-6 py-10 text-center">
      <p className="font-semibold text-ink">{title}</p>
      {children && <div className="mt-1.5 text-sm text-ink-2">{children}</div>}
    </div>
  );
}
