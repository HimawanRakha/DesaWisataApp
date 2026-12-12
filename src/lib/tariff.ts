// F07 — Tarif berbasis formula terbuka. Fungsi murni: dipakai server & klien (offline).
// tarif per malam = harga dasar kelas × faktor musim + Σ tambahan fasilitas  (dibulatkan ke Rp1.000)

export type TariffCfg = {
  version: number;
  basePrices: Record<string, number>;
  seasonFactors: Record<string, number>;
  facilityAddons: Record<string, number>;
  commissionPct: number;
  assistedFee: number;
};
export type SeasonRow = { name: string; startDate: string | Date; endDate: string | Date; kind: string };

export function parseTariff(row: {
  version: number; basePrices: string; seasonFactors: string; facilityAddons: string; commissionPct: number; assistedFee: number;
}): TariffCfg {
  return {
    version: row.version,
    basePrices: JSON.parse(row.basePrices),
    seasonFactors: JSON.parse(row.seasonFactors),
    facilityAddons: JSON.parse(row.facilityAddons),
    commissionPct: row.commissionPct,
    assistedFee: row.assistedFee,
  };
}

export function seasonFor(date: Date, seasons: SeasonRow[]): { kind: string; name: string } {
  const t = new Date(date); t.setHours(12, 0, 0, 0);
  for (const s of seasons) {
    const a = new Date(s.startDate); a.setHours(0, 0, 0, 0);
    const b = new Date(s.endDate); b.setHours(23, 59, 59, 999);
    if (t >= a && t <= b) return { kind: s.kind, name: s.name };
  }
  return { kind: "NORMAL", name: "Normal" };
}

export function nightlyRate(roomClass: string, facilities: string[], kind: string, cfg: TariffCfg) {
  const base = cfg.basePrices[roomClass] ?? 0;
  const factor = cfg.seasonFactors[kind] ?? 1;
  const addons = facilities.reduce((s, f) => s + (cfg.facilityAddons[f] ?? 0), 0);
  return Math.round((base * factor + addons) / 1000) * 1000;
}

export type Quote = {
  nights: number;
  perNight: { date: string; kind: string; rate: number }[];
  pricePerNight: number; // rata-rata per kamar per malam
  total: number;
  commission: number;
  ownerReceives: number;
};

export function quote(
  h: { roomClass: string; facilities: string[] | string },
  checkIn: Date | string,
  checkOut: Date | string,
  rooms: number,
  cfg: TariffCfg,
  seasons: SeasonRow[],
): Quote {
  const facilities = Array.isArray(h.facilities) ? h.facilities : JSON.parse(h.facilities || "[]");
  const a = new Date(checkIn); a.setHours(12, 0, 0, 0);
  const b = new Date(checkOut); b.setHours(12, 0, 0, 0);
  const perNight: Quote["perNight"] = [];
  for (let x = new Date(a); x < b; x = new Date(x.getTime() + 86_400_000)) {
    const s = seasonFor(x, seasons);
    perNight.push({ date: x.toISOString(), kind: s.kind, rate: nightlyRate(h.roomClass, facilities, s.kind, cfg) });
  }
  const nights = perNight.length;
  const sum = perNight.reduce((s, n) => s + n.rate, 0);
  const total = sum * Math.max(1, rooms);
  const commission = Math.round((total * cfg.commissionPct) / 100);
  return {
    nights,
    perNight,
    pricePerNight: nights ? Math.round(sum / nights) : 0,
    total,
    commission,
    ownerReceives: total - commission,
  };
}
