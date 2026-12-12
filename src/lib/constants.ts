export const ROLES = {
  ADMIN: "Pengurus koperasi",
  FINANCE: "Keuangan",
  INSPECTOR: "Petugas mutu",
  OWNER: "Pemilik homestay",
  AGENT: "Agen pendamping",
} as const;
export type Role = keyof typeof ROLES;

export const ROOM_CLASSES = { STANDAR: "Standar", MENENGAH: "Menengah", PREMIUM: "Premium" } as const;
export type RoomClass = keyof typeof ROOM_CLASSES;

export const FACILITIES: Record<string, string> = {
  WIFI: "Wi-Fi",
  AC: "AC",
  SARAPAN: "Sarapan",
  KM_DALAM: "Kamar mandi dalam",
  AIR_PANAS: "Air panas",
  PARKIR: "Parkir",
  DAPUR: "Dapur bersama",
  PEMANDU: "Pemandu lokal",
};

export const SEASON_LABEL = { LOW: "Sepi", NORMAL: "Normal", HIGH: "Ramai" } as const;

export const RES_STATUS: Record<string, { label: string; tone: string }> = {
  PENDING_OTP: { label: "Menunggu OTP", tone: "amber" },
  CONFIRMED: { label: "Akan datang", tone: "green" },
  CHECKED_IN: { label: "Sedang menginap", tone: "blue" },
  CHECKED_OUT: { label: "Selesai", tone: "slate" },
  CANCELLED: { label: "Dibatalkan", tone: "red" },
};

export const PAYOUT_STATUS: Record<string, { label: string; step: number }> = {
  PENDING: { label: "Menunggu persetujuan", step: 1 },
  APPROVED_1: { label: "Disetujui staf keuangan", step: 2 },
  APPROVED_2: { label: "Disetujui kepala keuangan", step: 3 },
  PAID: { label: "Sudah ditransfer", step: 4 },
};

export const CHECKLIST = [
  { key: "kapasitas", label: "Jumlah tamu tidak melebihi kapasitas terdaftar" },
  { key: "kasur", label: "Jumlah tempat tidur sesuai data" },
  { key: "kebersihan", label: "Kamar & kamar mandi bersih" },
  { key: "air", label: "Air bersih tersedia 24 jam" },
  { key: "keselamatan", label: "APAR / jalur evakuasi tersedia" },
  { key: "sampah", label: "Pengelolaan sampah sesuai aturan desa" },
  { key: "tarif", label: "Tarif yang ditagih sesuai formula" },
  { key: "qr", label: "Kartu QR reservasi terpasang / bisa ditunjukkan" },
];
