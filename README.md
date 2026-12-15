# DesaWisata Digital

Aplikasi pencatatan reservasi dan pembayaran homestay desa wisata (Varian F, EAS MPPL).
Satu basis kode berisi tiga bagian:

| Bagian | Alamat | Pengguna |
|---|---|---|
| Aplikasi HP (offline-first, PWA) | `/app` | Pemilik homestay, agen pendamping |
| Web admin | `/admin` | Pengurus koperasi, keuangan (tingkat 1 & 2), petugas mutu |
| Portal publik & verifikasi QR | `/`, `/verifikasi` | Wisatawan, siapa saja |

Rancangan lengkap ada di [`../docs/RANCANGAN_SISTEM.md`](../docs/RANCANGAN_SISTEM.md) dan
dokumen perencanaan di `../docs/Perencanaan_Proyek_DesaWisata_Digital.docx`.

## Menjalankan

Butuh Node.js 20 atau lebih baru.

```powershell
cd app
npm install
npm run setup
npm run dev
```

Buka http://localhost:3000. `npm run setup` membuat database SQLite (`prisma/dev.db`) dan mengisi data demo.
Tanggal data demo dihitung dari hari ini, jadi jalankan `npm run seed` lagi menjelang demo agar
"tamu tiba hari ini" dan antrian pembayaran tetap segar. Setelah seed ulang, semua akun harus masuk ulang.

Untuk mode produksi (dipakai saat menguji service worker/offline sungguhan):

```powershell
npm run build
npm start
```

## Akun demo

Semua kata sandi: `demo123`. Di halaman `/masuk` cukup klik nama akun.

| Akun | Peran | Masuk ke |
|---|---|---|
| pemilik@desawisata.id | Ibu Sri Wahyuni, pemilik Omah Sawah Imogiri & Griya Batik Giriloyo | Aplikasi HP |
| agen@desawisata.id | Agus Prasetyo, agen pendamping Imogiri | Aplikasi HP |
| admin@desawisata.id | Pengurus koperasi | Web admin |
| keuangan@desawisata.id | Staf keuangan (persetujuan tingkat 1) | Web admin |
| kepalakeuangan@desawisata.id | Kepala keuangan (persetujuan tingkat 2) | Web admin |
| mutu@desawisata.id | Petugas inspeksi mutu | Web admin |

**OTP demo:** semua kode OTP adalah `482913` selama `DEMO_OTP` terisi di `.env`. Di Vercel, tambahkan variabel yang sama.
Tanpa variabel itu, OTP dibuat acak. Bila kode ditolak karena kedaluwarsa (24 jam), tekan *Kirim ulang OTP*; kodenya tetap sama.

## Skenario demo (±10 menit)

**Pemesanan wisatawan:** buka homestay di portal, isi *Pesan lewat agen desa*, simpan halaman statusnya. Masuk sebagai
agen homestay itu (nama agen tertera di halamannya; Agus untuk Imogiri), buka *Pesanan*, lalu **Terima** atau **Tolak**.
Setelah diterima, pemilik menyetujui di aplikasinya atau menyebutkan OTP ke agen. Halaman status lalu menampilkan
kode dan QR. Contoh pesanan tersedia setelah `npm run seed` (**menghapus data lama di database lokal**).

1. **Portal** `/` — cari homestay, buka detail, lihat tarif dari formula terbuka.
2. **Pemilik, offline** — masuk sebagai Ibu Sri di jendela HP (DevTools → toggle device, lebar 390 px).
   Di DevTools → Network pilih **Offline**, lalu *Catat tamu*: tarif tetap terhitung, reservasi tersimpan
   dengan **satu centang** (tersimpan di HP) dan masuk antrian. Kembalikan ke **No throttling**: bar sinkron
   berjalan, centang menjadi **dua** (terkirim), kode `DW-…` dan QR muncul.
3. **Check-in → check-out** di detail reservasi; isi jumlah tamu aktual. Setelah check-out muncul garis waktu pembayaran.
4. **Agen + OTP** — masuk sebagai Agus. Reservasi "Rombongan Guru SDN 2 Klaten" menunggu OTP pemilik:
   kode salah (mis. 111111) ditolak, kode **482913** mengonfirmasi.
5. **Keuangan 2 tingkat** — `keuangan@` menyetujui T1 di *Pembayaran*; `kepalakeuangan@` menyetujui T2 dan
   menandai transfer (penyetuju T1 tidak bisa menyetujui T2). SMS ke pemilik tercatat di *SMS & WhatsApp*.
6. **Rekonsiliasi** — unduh "contoh file bank", impor; sistem mencocokkan VA + nominal (ada 1 selisih dan 1 tidak dikenal).
7. **Mutu & kapasitas** — *Daya dukung desa* dan *Inspeksi mutu* (Joglo Pak Harjo 9/8 tamu terdeteksi saat check-in).
8. **Tarif** — sahkan formula versi baru; perangkat menerima formula saat sinkron berikutnya.
9. **Dashboard MOV** — empat indikator keberhasilan dihitung langsung dari transaksi, plus batas pengaman.
10. **Verifikasi QR** — buka `/verifikasi/<token>` dari QR reservasi: nama tamu disamarkan (UU PDP).

## Deploy ke Vercel

SQLite tidak bisa dipakai di Vercel, jadi versi online memakai PostgreSQL.

1. Di proyek Vercel: **Storage → Create Database → Neon (Postgres)**, hubungkan ke proyek. `DATABASE_URL` terisi otomatis.
2. **Settings → Environment Variables**: tambahkan `AUTH_SECRET`, isi teks acak minimal 32 karakter.
3. Bila kode ini ada di subfolder repo, atur **Root Directory** ke folder yang berisi `package.json`.
4. Deploy ulang. `scripts/vercel-build.mjs` membuat tabel dan mengisi data demo bila database kosong.
   Build berhenti dengan pesan jelas bila salah satu variabel belum ada.

Untuk mengisi ulang data demo online (data lama terhapus), set `RESEED=1`, deploy sekali, lalu hapus variabelnya.

## Teknologi

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Prisma 6 + SQLite (lokal)
atau PostgreSQL (Vercel) · Dexie (IndexedDB) untuk penyimpanan lokal · service worker manual ·
JWT (jose) di cookie httpOnly · Recharts · qrcode.

## Struktur penting

```
prisma/schema.prisma      model data (ERD di dokumen rancangan)
prisma/seed.ts            data demo 3 kecamatan pilot
src/lib/tariff.ts         formula tarif (dipakai di HP dan server)
src/lib/offline/          Dexie + outbox + sinkronisasi
src/lib/sync.ts           POST /api/sync: idempoten, resolusi konflik
src/lib/reservations.ts   aturan bisnis reservasi, kapasitas, OTP
src/lib/bookings.ts       pesanan wisatawan ke agen
src/lib/payouts.ts        persetujuan 2 tingkat, transfer, rekonsiliasi
src/lib/mov.ts            indikator MOV & guardrail
src/app/app/              aplikasi HP
src/app/admin/            web admin
src/app/(portal)/         portal publik & verifikasi
public/sw.js              service worker
```

SMS/WhatsApp dan transfer bank disimulasikan (dicatat di tabel `Notification` dan `BankMutation`).
