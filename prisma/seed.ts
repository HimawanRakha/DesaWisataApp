/* Data demo DesaWisata Digital — tanggal dibuat relatif terhadap hari ini agar demo selalu segar. */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import { parseTariff, quote } from "../src/lib/tariff";

const prisma = new PrismaClient();

// PRNG deterministik supaya data seed sama setiap kali.
let seed = 20270201;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const code = (n: number, al = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789") => Array.from({ length: n }, () => al[Math.floor(rnd() * al.length)]).join("");

const DAY = 86_400_000;
const today = new Date(); today.setHours(0, 0, 0, 0);
const day = (offset: number) => new Date(today.getTime() + offset * DAY);
const addWorkdays = (d: Date, n: number) => {
  const x = new Date(d);
  while (n > 0) { x.setDate(x.getDate() + 1); if (x.getDay() !== 0 && x.getDay() !== 6) n--; }
  x.setHours(10 + int(0, 5), int(0, 59));
  return x;
};

async function main() {
  if (process.env.SEED_IF_EMPTY && (await prisma.user.count()) > 0) {
    console.log("Database sudah berisi data, seed dilewati.");
    return;
  }
  // Bersihkan (urutan sesuai relasi).
  for (const m of ["bookingRequest", "bankMutation", "payout", "agentFee", "otp", "reservation", "inspection", "homestay", "notification", "auditLog", "syncOp", "user", "kecamatan", "tariffConfig", "season", "appSetting"] as const) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (prisma as any)[m].deleteMany();
  }

  const kec = {
    P1: await prisma.kecamatan.create({ data: { code: "P1", name: "Imogiri", province: "DI Yogyakarta", dailyGuestCapacity: 60 } }),
    P2: await prisma.kecamatan.create({ data: { code: "P2", name: "Pujut", province: "Nusa Tenggara Barat", dailyGuestCapacity: 45 } }),
    P3: await prisma.kecamatan.create({ data: { code: "P3", name: "Ubud", province: "Bali", dailyGuestCapacity: 80 } }),
  };

  const pw = await bcrypt.hash("demo123", 10);
  const mk = (name: string, email: string, phone: string, role: string, kecamatanId: string | null = null, financeLevel = 1) =>
    prisma.user.create({ data: { name, email, phone, role, kecamatanId, financeLevel, passwordHash: pw } });

  const admin = await mk("Bapak Wayan Sudarsana", "admin@desawisata.id", "081100000001", "ADMIN");
  const fin1 = await mk("Dewi Lestari", "keuangan@desawisata.id", "081100000002", "FINANCE", null, 1);
  const fin2 = await mk("Ir. Hendra Gunawan", "kepalakeuangan@desawisata.id", "081100000003", "FINANCE", null, 2);
  const inspector = await mk("Rina Marlina", "mutu@desawisata.id", "081100000004", "INSPECTOR");
  const agent1 = await mk("Agus Prasetyo", "agen@desawisata.id", "081234500010", "AGENT", kec.P1.id);
  const agent2 = await mk("Komang Ayu", "agen.bali@desawisata.id", "081234500011", "AGENT", kec.P3.id);
  const agent3 = await mk("Lalu Hamdani", "agen.lombok@desawisata.id", "081234500012", "AGENT", kec.P2.id);
  const agentsBy: Record<string, string[]> = { P1: [agent1.id], P2: [agent3.id], P3: [agent2.id] };

  const owners = {
    sri: await mk("Ibu Sri Wahyuni", "pemilik@desawisata.id", "081325550101", "OWNER", kec.P1.id),
    harjo: await mk("Pak Harjo Sutrisno", "harjo@desawisata.id", "081325550102", "OWNER", kec.P1.id),
    tini: await mk("Ibu Sumartini", "tini@desawisata.id", "081325550103", "OWNER", kec.P1.id),
    yanto: await mk("Pak Suryanto", "yanto@desawisata.id", "081325550104", "OWNER", kec.P1.id),
    baiq: await mk("Baiq Nurhayati", "baiq@desawisata.id", "087765550201", "OWNER", kec.P2.id),
    zul: await mk("Zulkarnain", "zul@desawisata.id", "087765550202", "OWNER", kec.P2.id),
    rahma: await mk("Rahmawati", "rahma@desawisata.id", "087765550203", "OWNER", kec.P2.id),
    made: await mk("I Made Artawan", "made@desawisata.id", "085737550301", "OWNER", kec.P3.id),
    putu: await mk("Ni Putu Sari", "putu@desawisata.id", "085737550302", "OWNER", kec.P3.id),
    ketut: await mk("I Ketut Wirawan", "ketut@desawisata.id", "085737550303", "OWNER", kec.P3.id),
    nyoman: await mk("Nyoman Suarta", "nyoman@desawisata.id", "085737550304", "OWNER", kec.P3.id),
  };

  // F07 — formula tarif (versi 1 lama, versi 2 aktif disahkan forum).
  await prisma.tariffConfig.create({
    data: {
      version: 1, active: false, approvedBy: "Draf tim proyek",
      basePrices: JSON.stringify({ STANDAR: 180000, MENENGAH: 280000, PREMIUM: 420000 }),
      seasonFactors: JSON.stringify({ LOW: 0.9, NORMAL: 1, HIGH: 1.25 }),
      facilityAddons: JSON.stringify({ WIFI: 10000, AC: 30000, SARAPAN: 25000, KM_DALAM: 20000, AIR_PANAS: 10000 }),
      commissionPct: 5, assistedFee: 5000, note: "Usulan awal sebelum lokakarya formula tarif",
      createdAt: day(-150),
    },
  });
  const tariffRow = await prisma.tariffConfig.create({
    data: {
      version: 2, active: true, approvedBy: "Forum pengelola homestay & board (lokakarya formula tarif)",
      basePrices: JSON.stringify({ STANDAR: 200000, MENENGAH: 300000, PREMIUM: 450000 }),
      seasonFactors: JSON.stringify({ LOW: 0.9, NORMAL: 1, HIGH: 1.3 }),
      facilityAddons: JSON.stringify({ WIFI: 10000, AC: 35000, SARAPAN: 30000, KM_DALAM: 20000, AIR_PANAS: 15000, PARKIR: 0, DAPUR: 0, PEMANDU: 0 }),
      commissionPct: 5, assistedFee: 5000, note: "Disahkan; berlaku untuk seluruh homestay pilot",
      createdAt: day(-120),
    },
  });
  const cfg = parseTariff(tariffRow);

  const y = today.getFullYear();
  const seasons = await Promise.all([
    prisma.season.create({ data: { name: "Libur Natal & Tahun Baru", startDate: new Date(y, 11, 19), endDate: new Date(y + 1, 0, 4), kind: "HIGH" } }),
    prisma.season.create({ data: { name: "Musim sepi awal tahun", startDate: new Date(y + 1, 0, 12), endDate: new Date(y + 1, 2, 20), kind: "LOW" } }),
    prisma.season.create({ data: { name: "Libur sekolah", startDate: new Date(y + 1, 5, 21), endDate: new Date(y + 1, 6, 18), kind: "HIGH" } }),
    prisma.season.create({ data: { name: "Puncak wisman Bali", startDate: new Date(y + 1, 6, 19), endDate: new Date(y + 1, 7, 31), kind: "HIGH" } }),
    prisma.season.create({ data: { name: "Musim sepi November", startDate: new Date(y, 10, 1), endDate: new Date(y, 10, 30), kind: "LOW" } }),
  ]);

  type H = { name: string; owner: keyof typeof owners; k: keyof typeof kec; village: string; rooms: number; cap: number; cls: string; fac: string[]; photo: string; lat: number; lng: number; desc: string; verified?: boolean };
  const H: H[] = [
    { name: "Omah Sawah Imogiri", owner: "sri", k: "P1", village: "Desa Wukirsari", rooms: 3, cap: 6, cls: "MENENGAH", fac: ["WIFI", "SARAPAN", "KM_DALAM", "PARKIR"], photo: "/img/p3.jpg", lat: -7.9286, lng: 110.3922, desc: "Rumah limasan di tepi sawah, lima menit jalan kaki ke sentra batik tulis Giriloyo.", verified: true },
    { name: "Griya Batik Giriloyo", owner: "sri", k: "P1", village: "Desa Wukirsari", rooms: 2, cap: 4, cls: "STANDAR", fac: ["WIFI", "SARAPAN"], photo: "/img/room1.jpg", lat: -7.9301, lng: 110.3951, desc: "Kamar sederhana di rumah perajin batik; tamu bisa ikut membatik di pendopo.", verified: true },
    { name: "Joglo Pak Harjo", owner: "harjo", k: "P1", village: "Desa Karangtengah", rooms: 4, cap: 8, cls: "PREMIUM", fac: ["WIFI", "AC", "SARAPAN", "KM_DALAM", "AIR_PANAS", "PARKIR"], photo: "/img/p4.jpg", lat: -7.9402, lng: 110.4011, desc: "Joglo kayu jati dengan pendopo luas, cocok untuk keluarga besar dan rombongan kecil.", verified: true },
    { name: "Pondok Mangunan", owner: "tini", k: "P1", village: "Desa Mangunan", rooms: 2, cap: 4, cls: "STANDAR", fac: ["SARAPAN", "PARKIR"], photo: "/img/p9.jpg", lat: -7.9407, lng: 110.4245, desc: "Dekat kebun buah dan hutan pinus Mangunan; sejuk dan tenang.", verified: false },
    { name: "Wisma Kebun Kopi", owner: "yanto", k: "P1", village: "Desa Mangunan", rooms: 3, cap: 6, cls: "MENENGAH", fac: ["WIFI", "SARAPAN", "KM_DALAM", "PEMANDU"], photo: "/img/p5.jpg", lat: -7.9441, lng: 110.4302, desc: "Homestay di antara kebun kopi rakyat, tersedia tur panen dan sangrai kopi.", verified: true },
    { name: "Bale Sade Lombok", owner: "baiq", k: "P2", village: "Desa Rembitan", rooms: 3, cap: 6, cls: "STANDAR", fac: ["SARAPAN", "PEMANDU"], photo: "/img/p8.jpg", lat: -8.8466, lng: 116.2962, desc: "Rumah tradisional Sasak dekat Dusun Sade; belajar menenun songket bersama warga.", verified: true },
    { name: "Homestay Kuta Mandalika", owner: "zul", k: "P2", village: "Desa Kuta", rooms: 4, cap: 8, cls: "MENENGAH", fac: ["WIFI", "AC", "SARAPAN", "KM_DALAM"], photo: "/img/p12.jpg", lat: -8.8932, lng: 116.2779, desc: "Sepuluh menit ke Pantai Kuta dan Tanjung Aan; sinyal terbatas, Wi-Fi titik layanan desa.", verified: true },
    { name: "Rumah Tenun Sukarara", owner: "rahma", k: "P2", village: "Desa Sukarara", rooms: 2, cap: 4, cls: "STANDAR", fac: ["SARAPAN"], photo: "/img/room2.jpg", lat: -8.6813, lng: 116.2581, desc: "Menginap di keluarga penenun; sarapan nasi balap puyung.", verified: false },
    { name: "Pondok Selong Belanak", owner: "zul", k: "P2", village: "Desa Selong Belanak", rooms: 2, cap: 4, cls: "MENENGAH", fac: ["WIFI", "KM_DALAM", "PARKIR"], photo: "/img/p10.jpg", lat: -8.8731, lng: 116.1513, desc: "Dekat pantai landai untuk belajar selancar.", verified: true },
    { name: "Umah Tegallalang", owner: "made", k: "P3", village: "Desa Tegallalang", rooms: 4, cap: 8, cls: "PREMIUM", fac: ["WIFI", "AC", "SARAPAN", "KM_DALAM", "AIR_PANAS"], photo: "/img/p2.jpg", lat: -8.4342, lng: 115.2793, desc: "Pemandangan terasering Tegallalang langsung dari teras kamar.", verified: true },
    { name: "Griya Penestanan", owner: "putu", k: "P3", village: "Desa Sayan", rooms: 3, cap: 6, cls: "MENENGAH", fac: ["WIFI", "SARAPAN", "KM_DALAM", "AIR_PANAS"], photo: "/img/p1.jpg", lat: -8.5069, lng: 115.2489, desc: "Rumah keluarga Bali dengan pura keluarga; jalan setapak ke sawah Penestanan.", verified: true },
    { name: "Pondok Campuhan", owner: "ketut", k: "P3", village: "Desa Kedewatan", rooms: 3, cap: 6, cls: "MENENGAH", fac: ["WIFI", "SARAPAN", "KM_DALAM"], photo: "/img/p8.jpg", lat: -8.5014, lng: 115.2531, desc: "Dekat jalur Bukit Campuhan, ideal untuk jalan pagi.", verified: true },
    { name: "Bale Bengong Petulu", owner: "nyoman", k: "P3", village: "Desa Petulu", rooms: 2, cap: 4, cls: "STANDAR", fac: ["SARAPAN", "PARKIR"], photo: "/img/p9.jpg", lat: -8.4894, lng: 115.2697, desc: "Sore hari ribuan kokokan pulang ke pohon desa — pemandangan khas Petulu.", verified: false },
    { name: "Umah Ubud Kelod", owner: "putu", k: "P3", village: "Desa Peliatan", rooms: 3, cap: 6, cls: "PREMIUM", fac: ["WIFI", "AC", "SARAPAN", "KM_DALAM", "AIR_PANAS"], photo: "/img/p5.jpg", lat: -8.5183, lng: 115.2721, desc: "Dekat Puri Peliatan; tamu bisa menonton latihan tari legong.", verified: true },
  ];

  const homestays = [] as Awaited<ReturnType<typeof prisma.homestay.create>>[];
  for (let i = 0; i < H.length; i++) {
    const h = H[i];
    homestays.push(await prisma.homestay.create({
      data: {
        code: `${h.k}-${String(i + 1).padStart(3, "0")}`,
        name: h.name, ownerId: owners[h.owner].id, kecamatanId: kec[h.k].id, village: h.village,
        address: `${h.village}, Kec. ${kec[h.k].name}, ${kec[h.k].province}`,
        lat: h.lat, lng: h.lng, rooms: h.rooms, capacity: h.cap, roomClass: h.cls,
        facilities: JSON.stringify(h.fac), description: h.desc, photoUrl: h.photo,
        capacityVerified: h.verified ?? false, createdAt: day(-140),
      },
    }));
  }

  const first = ["Andi", "Budi", "Citra", "Dimas", "Eka", "Fajar", "Gita", "Hana", "Irfan", "Joko", "Kartika", "Lukas", "Maya", "Nanda", "Oki", "Putri", "Rizky", "Sinta", "Tomi", "Wulan", "Yusuf", "Emma", "Liam", "Sophie", "Kenji"];
  const last = ["Saputra", "Wijaya", "Lestari", "Pratama", "Santoso", "Halim", "Nugroho", "Rahman", "Kusuma", "Hartono", "Müller", "Tanaka", "Smith"];
  const roomsUsed = new Map<string, { a: number; b: number; rooms: number }[]>();
  const free = (hid: string, a: number, b: number, rooms: number, max: number) => {
    const list = roomsUsed.get(hid) ?? [];
    for (let d = a; d < b; d++) {
      const used = list.filter((x) => x.a <= d && x.b > d).reduce((s, x) => s + x.rooms, 0);
      if (used + rooms > max) return false;
    }
    list.push({ a, b, rooms }); roomsUsed.set(hid, list);
    return true;
  };

  const sri = owners.sri;
  type Plan = { h: (typeof homestays)[number]; startOffset: number; nights: number; guests: number; status: string; viaAgent?: boolean; assisted?: boolean; actualExtra?: number; name?: string; phone?: string; demo?: boolean; payout?: string };
  const plans: Plan[] = [];

  // Riwayat 150 hari: sebagian besar homestay aktif (penggunaan ±80%), kecuali 2–3 homestay yang belum memakai.
  const inactive = new Set(["Bale Bengong Petulu", "Rumah Tenun Sukarara"]);
  for (const h of homestays) {
    const n = inactive.has(h.name) ? int(1, 2) : int(7, 12);
    for (let i = 0; i < n; i++) {
      const startOffset = inactive.has(h.name) ? int(-150, -60) : int(-150, -3);
      const nights = int(1, 3);
      const guests = Math.min(h.capacity, int(1, 4));
      plans.push({ h, startOffset, nights, guests, status: "DONE", viaAgent: rnd() < 0.45, actualExtra: rnd() < 0.012 ? int(1, 2) : 0 });
    }
    // Reservasi mendatang
    if (!inactive.has(h.name)) for (let i = 0; i < int(1, 3); i++) plans.push({ h, startOffset: int(2, 30), nights: int(1, 3), guests: Math.min(h.capacity, int(1, 4)), status: "CONFIRMED", viaAgent: rnd() < 0.4 });
  }

  // Skenario demo khusus untuk Ibu Sri (pemilik@desawisata.id) & agen Agus.
  const omah = homestays[0], griya = homestays[1];
  plans.push({ h: omah, startOffset: -2, nights: 2, guests: 3, status: "CHECKED_IN", name: "Keluarga Rizky Pratama", phone: "081299887766" });
  plans.push({ h: griya, startOffset: 0, nights: 2, guests: 2, status: "CONFIRMED", name: "Sophie Laurent", phone: "+33612345678", viaAgent: true, assisted: true });
  plans.push({ h: omah, startOffset: 0, nights: 1, guests: 2, status: "CONFIRMED", name: "Hana Kusuma", phone: "081377665544" });
  plans.push({ h: omah, startOffset: 5, nights: 2, guests: 4, status: "PENDING_OTP", name: "Rombongan Guru SDN 2 Klaten", phone: "081255443322", viaAgent: true, assisted: true });
  plans.push({ h: homestays[2], startOffset: -1, nights: 3, guests: 9, status: "CHECKED_IN", name: "Rombongan Arisan Bu Tejo", phone: "081266554433", actualExtra: 0 }); // melebihi kapasitas 8

  // Antrian pembayaran untuk demo persetujuan 2 tingkat.
  plans.push({ h: griya, startOffset: -3, nights: 2, guests: 2, status: "DONE", name: "Bayu Saputra", phone: "081311223344", payout: "PENDING" });
  plans.push({ h: homestays[3], startOffset: -4, nights: 3, guests: 3, status: "DONE", name: "Lestari Wulandari", phone: "081322334455", payout: "PENDING" });
  plans.push({ h: homestays[4], startOffset: -6, nights: 3, guests: 2, status: "DONE", name: "Andi Firmansyah", phone: "081333445566", payout: "APPROVED_1" });
  for (const p of plans.slice(-8)) p.demo = true;

  // Skenario demo diproses lebih dulu agar slot kamarnya tidak terpakai data acak.
  plans.sort((a, b) => (a.demo ? -1000 : 0) + a.startOffset - ((b.demo ? -1000 : 0) + b.startOffset));
  let created = 0;
  for (const p of plans) {
    const a = p.startOffset, b = p.startOffset + p.nights;
    if (!free(p.h.id, a, b, 1, p.h.rooms)) continue;
    const checkIn = day(a), checkOut = day(b);
    const q = quote({ roomClass: p.h.roomClass, facilities: p.h.facilities }, checkIn, checkOut, 1, cfg, seasons);
    const kc = Object.values(kec).find((k) => k.id === p.h.kecamatanId)!;
    const agentId = p.viaAgent ? pick(agentsBy[kc.code]) : null;
    const assisted = p.assisted ?? (agentId ? rnd() < 0.7 : false);
    const status = p.status === "DONE" ? (b <= 0 ? "CHECKED_OUT" : "CHECKED_IN") : p.status;
    const isPast = status === "CHECKED_OUT" || status === "CHECKED_IN";
    const actual = isPast ? p.guests + (p.actualExtra ?? 0) : null;
    const createdAt = new Date(checkIn.getTime() - int(2, 20) * DAY);
    const r = await prisma.reservation.create({
      data: {
        id: randomUUID(),
        code: `DW-${String(checkIn.getFullYear()).slice(2)}${String(checkIn.getMonth() + 1).padStart(2, "0")}-${code(4)}`,
        qrToken: code(16, "abcdefghijkmnpqrstuvwxyz23456789"),
        homestayId: p.h.id,
        guestName: p.name ?? `${pick(first)} ${pick(last)}`,
        guestPhone: p.phone ?? `08${int(11, 59)}${int(10000000, 99999999)}`,
        guestCount: p.guests, actualGuestCount: actual, rooms: 1,
        checkIn, checkOut, nights: q.nights, pricePerNight: q.pricePerNight, totalAmount: q.total, commission: q.commission,
        channel: agentId ? "AGENT" : "DIRECT", agentId, assisted,
        createdById: assisted && agentId ? agentId : p.h.ownerId,
        otpConfirmedAt: assisted && status !== "PENDING_OTP" ? createdAt : null,
        status,
        checkedInAt: isPast ? new Date(checkIn.getTime() + 14 * 3600_000) : null,
        checkedOutAt: status === "CHECKED_OUT" ? new Date(checkOut.getTime() + 11 * 3600_000) : null,
        source: rnd() < 0.35 ? "OFFLINE_SYNC" : "ONLINE",
        deviceId: `dev-${code(6)}`,
        createdAt,
      },
    });
    created++;
    if (status === "PENDING_OTP") {
      await prisma.otp.create({ data: { reservationId: r.id, code: "482913", phone: sri.phone, expiresAt: new Date(Date.now() + 24 * 3600_000) } });
      await prisma.notification.create({ data: { channel: "SMS", to: sri.phone, message: `DesaWisata: Agen Agus Prasetyo mencatat tamu ${r.guestName} (${r.guestCount} org) di ${p.h.name}. Kode OTP: 482913. Sebutkan kode ini ke agen bila benar.`, refType: "Reservation", refId: r.id } });
    }
    if (status === "CHECKED_OUT") {
      const coAt = r.checkedOutAt!;
      const age = Math.round((today.getTime() - coAt.getTime()) / DAY);
      // Proses pembayaran makin cepat seiring waktu (dampak SOP 2 tingkat): dulu ±9 hari kerja, kini ±3–5.
      const wd = age > 90 ? int(8, 12) : age > 45 ? int(5, 8) : int(2, 5);
      const paidAt = addWorkdays(coAt, wd);
      let status2 = "PAID";
      if (paidAt > new Date()) status2 = age <= 1 ? "PENDING" : age <= 3 ? "APPROVED_1" : "APPROVED_2";
      if (p.payout) status2 = p.payout;
      const va = `8808${p.h.code.replace(/\D/g, "").padStart(4, "0")}${String(created).padStart(6, "0")}`;
      const payout = await prisma.payout.create({
        data: {
          reservationId: r.id, homestayId: p.h.id, amount: r.totalAmount - r.commission, vaNumber: va, checkoutAt: coAt, status: status2,
          approved1At: status2 !== "PENDING" ? addWorkdays(coAt, 1) : null, approved1By: status2 !== "PENDING" ? fin1.name : null,
          approved2At: ["APPROVED_2", "PAID"].includes(status2) ? addWorkdays(coAt, Math.max(1, wd - 1)) : null,
          approved2By: ["APPROVED_2", "PAID"].includes(status2) ? fin2.name : null,
          paidAt: status2 === "PAID" ? paidAt : null,
          bankRef: status2 === "PAID" ? `TRF${code(8, "0123456789")}` : null,
          reconciled: false,
        },
      });
      if (status2 === "PAID") {
        // Mutasi bank: hampir semua cocok; beberapa lama tidak cocok (selisih catatan ±4%).
        const roll = rnd();
        const st = age > 100 && roll < 0.12 ? "AMOUNT_MISMATCH" : roll < 0.03 ? "MISSING" : "MATCHED";
        if (st !== "MISSING") {
          await prisma.bankMutation.create({
            data: { batch: `B${paidAt.toISOString().slice(0, 10).replace(/-/g, "")}`, date: paidAt, reference: va, amount: st === "MATCHED" ? payout.amount : payout.amount - 50000, description: `TRF KOPERASI DESAWISATA ${r.code}`, payoutId: payout.id, status: st },
          });
          if (st === "MATCHED") await prisma.payout.update({ where: { id: payout.id }, data: { reconciled: true } });
        }
      }
      if (agentId) {
        await prisma.agentFee.create({ data: { agentId, reservationId: r.id, amount: Math.round(r.commission * 0.4), kind: "COMMISSION_SHARE", createdAt: coAt } });
        if (assisted) await prisma.agentFee.create({ data: { agentId, reservationId: r.id, amount: cfg.assistedFee, kind: "ASSIST_FEE", createdAt: coAt } });
      }
    }
    await prisma.auditLog.create({ data: { actorId: r.createdById, action: "reservation.create", entity: "Reservation", entityId: r.id, data: JSON.stringify({ code: r.code, total: r.totalAmount }), deviceId: r.deviceId, source: r.source, createdAt } });
  }

  // Pesanan wisatawan yang menunggu jawaban agen Agus.
  const bIn = day(12), bOut = day(14);
  await prisma.bookingRequest.create({
    data: {
      code: "PS-DEMO01", token: randomUUID(), homestayId: omah.id, agentId: agent1.id, guestName: "Nadia Putri", guestPhone: "081244556677", guestCount: 2,
      checkIn: bIn, checkOut: bOut, estimatedTotal: quote({ roomClass: omah.roomClass, facilities: omah.facilities }, bIn, bOut, 1, cfg, seasons).total,
      note: "Datang sore, sekitar pukul 16.00.",
    },
  });

  // Satu mutasi bank tanpa pasangan (perlu ditelusuri keuangan).
  await prisma.bankMutation.create({ data: { batch: "B-LAMA", date: day(-40), reference: "8808999999999", amount: 425000, description: "TRF TIDAK DIKENAL", status: "UNMATCHED" } });

  // F08 — inspeksi: sebagian besar patuh, satu tidak patuh.
  const CHECK = ["kapasitas", "kasur", "kebersihan", "air", "keselamatan", "sampah", "tarif", "qr"];
  for (const h of homestays) {
    if (!h.capacityVerified) continue;
    const bad = h.name === "Pondok Campuhan";
    const checklist = CHECK.map((k) => ({ key: k, ok: bad ? !["kapasitas", "keselamatan"].includes(k) : k === "kapasitas" || rnd() > 0.08 }));
    await prisma.inspection.create({
      data: {
        homestayId: h.id, inspectorId: inspector.id, date: day(-int(10, 70)), checklist: JSON.stringify(checklist),
        observedGuests: bad ? h.capacity + 2 : int(0, h.capacity), observedBeds: h.rooms * 2, compliant: !bad && checklist[0].ok,
        score: Math.round((checklist.filter((c) => c.ok).length / CHECK.length) * 100), notes: bad ? "Kasur tambahan di ruang tamu; tamu 8 orang untuk kapasitas 6." : "Sesuai.",
        lat: h.lat, lng: h.lng,
      },
    });
  }

  await prisma.notification.create({ data: { channel: "WA", to: "081299887766", message: "Halo Keluarga Rizky Pratama, selamat datang di Omah Sawah Imogiri. Simpan kode QR reservasi Anda.", createdAt: day(-2) } });

  // Pengaturan guardrail.
  const d30 = new Date(Date.now() - 30 * DAY);
  const inc = await prisma.agentFee.aggregate({ where: { createdAt: { gte: d30 } }, _sum: { amount: true } });
  await prisma.appSetting.createMany({
    data: [
      { key: "monthlyOperatingCost", value: "1800000" },
      { key: "manualCostPerTx", value: "60000" },
      { key: "agentCommissionSharePct", value: "40" },
      { key: "agentIncomeBaseline30d", value: String(Math.round((inc._sum.amount ?? 100000) / 0.96)) },
    ],
  });

  await prisma.auditLog.create({ data: { actorId: admin.id, action: "tariff.activate", entity: "TariffConfig", entityId: tariffRow.id, data: JSON.stringify({ version: 2 }), createdAt: day(-120) } });
  console.log(`Seed selesai: ${homestays.length} homestay, ${created} reservasi.`);
}

main().finally(() => prisma.$disconnect());
