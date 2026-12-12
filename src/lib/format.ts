// Utilitas format — dipakai di server dan di klien (offline).
export const rupiah = (n: number) =>
  "Rp" + Math.round(n).toLocaleString("id-ID");

export const rupiahShort = (n: number) => {
  if (Math.abs(n) >= 1_000_000_000) return `Rp${(n / 1_000_000_000).toLocaleString("id-ID", { maximumFractionDigits: 2 })} M`;
  if (Math.abs(n) >= 1_000_000) return `Rp${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (Math.abs(n) >= 1_000) return `Rp${(n / 1_000).toLocaleString("id-ID", { maximumFractionDigits: 0 })} rb`;
  return rupiah(n);
};

const d = (v: Date | string) => (typeof v === "string" ? new Date(v) : v);

export const tanggal = (v: Date | string) =>
  d(v).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

export const tanggalPendek = (v: Date | string) =>
  d(v).toLocaleDateString("id-ID", { day: "numeric", month: "short" });

export const jam = (v: Date | string) =>
  d(v).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

export const tanggalJam = (v: Date | string) => `${tanggal(v)} ${jam(v)}`;

/** Tanggal lokal YYYY-MM-DD (untuk input type=date). */
export const isoDate = (v: Date | string) => {
  const x = d(v);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
};

export const startOfDay = (v: Date | string) => {
  const x = new Date(d(v));
  x.setHours(0, 0, 0, 0);
  return x;
};

export const nightsBetween = (a: Date | string, b: Date | string) =>
  Math.max(0, Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86_400_000));

/** Jumlah hari kerja (Senin–Jumat) dari a sampai b. */
export const workdaysBetween = (a: Date | string, b: Date | string) => {
  let x = startOfDay(a);
  const end = startOfDay(b);
  let n = 0;
  while (x < end) {
    x = new Date(x.getTime() + 86_400_000);
    const day = x.getDay();
    if (day !== 0 && day !== 6) n++;
  }
  return n;
};

export const maskName = (name: string) =>
  name
    .split(" ")
    .map((w) => (w.length <= 2 ? w : w[0] + "•".repeat(Math.min(4, w.length - 2)) + w[w.length - 1]))
    .join(" ");

export const maskPhone = (p: string) => (p.length > 6 ? p.slice(0, 4) + "••••" + p.slice(-3) : p);

export const pct = (n: number, digits = 0) => `${(n * 100).toLocaleString("id-ID", { maximumFractionDigits: digits })}%`;
