import type { Indicator } from "@/lib/mov";

/** Skala dari baseline ke target: posisi kondisi sekarang di jalur perbaikan. */
export default function Meter({ ind }: { ind: Indicator }) {
  const scales: Record<string, { from: number; to: number; target: number; lowerBetter: boolean; unit: (n: number) => string }> = {
    mismatch: { from: 0.2, to: 0, target: 0.05, lowerBetter: true, unit: (n) => `${Math.round(n * 100)}%` },
    payment: { from: 15, to: 0, target: 5, lowerBetter: true, unit: (n) => `${n} hr` },
    capacity: { from: 0.25, to: 0, target: 0.1, lowerBetter: true, unit: (n) => `${Math.round(n * 100)}%` },
    usage: { from: 0, to: 1, target: 0.7, lowerBetter: false, unit: (n) => `${Math.round(n * 100)}%` },
    cost: { from: 1.5, to: 0.5, target: 1, lowerBetter: true, unit: (n) => `${Math.round(n * 100)}%` },
    agent: { from: 0.6, to: 1.2, target: 0.9, lowerBetter: false, unit: (n) => `${Math.round(n * 100)}%` },
  };
  const s = scales[ind.key];
  const pos = (v: number) => Math.min(1, Math.max(0, (v - s.from) / (s.to - s.from)));
  const baselineVal = { mismatch: 0.17, payment: 14, capacity: 0.2, usage: 0, cost: 1, agent: 1 }[ind.key] ?? s.from;
  const p = pos(ind.value), t = pos(s.target), b = pos(baselineVal);
  return (
    <div className="mt-4" aria-hidden>
      <div className="relative h-2.5 rounded-full bg-mist">
        <div className="absolute inset-y-0 rounded-r-full bg-moss-2" style={{ left: `${t * 100}%`, right: 0 }} />
        <span className="absolute top-1/2 h-4 w-0.5 -translate-y-1/2 bg-ink-3" style={{ left: `${b * 100}%` }} />
        <span className={`absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-4 ring-white ${ind.ok ? "bg-forest" : "bg-sun"}`} style={{ left: `${p * 100}%` }} />
      </div>
      <div className="relative mt-2 h-4 text-[11px] text-ink-3">
        <span className="absolute -translate-x-1/2" style={{ left: `${b * 100}%` }}>awal</span>
        <span className="absolute -translate-x-1/2 font-semibold text-forest-3" style={{ left: `${t * 100}%` }}>target</span>
      </div>
    </div>
  );
}
