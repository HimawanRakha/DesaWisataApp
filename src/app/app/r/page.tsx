"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import QRCode from "qrcode";
import { CalendarDays, MessageCircle, Minus, Phone, Plus, Users } from "lucide-react";
import { ldb } from "@/lib/offline/db";
import { cancelLocal, checkInLocal, checkOutLocal, confirmOtpLocal, LocalError, updateLocal } from "@/lib/offline/store";
import { PayoutBadge, StatusBadge } from "@/components/ui";
import SyncTicks from "@/components/SyncTicks";
import { PAYOUT_STATUS } from "@/lib/constants";
import { isoDate, rupiah, tanggal, tanggalJam } from "@/lib/format";
import { PageHead, useApp } from "../AppShell";

function Detail() {
  const sp = useSearchParams();
  const id = sp.get("id") || "";
  const isNew = sp.get("baru") === "1";
  const { user, online } = useApp();
  const r = useLiveQuery(() => ldb.reservations.get(id), [id]);
  const h = useLiveQuery(() => (r ? ldb.homestays.get(r.homestayId) : undefined), [r?.homestayId]);
  const payout = useLiveQuery(() => ldb.payouts.where("reservationId").equals(id).first(), [id]);
  const issues = useLiveQuery(() => ldb.issues.filter((i) => i.entityId === id).toArray(), [id], []);
  const [qr, setQr] = useState("");
  const [otp, setOtp] = useState("");
  const [actual, setActual] = useState<number | null>(null);
  const [mode, setMode] = useState<"" | "cancel" | "edit">("");
  const [reason, setReason] = useState("Tamu membatalkan");
  const [edit, setEdit] = useState({ guestCount: 1, checkIn: "", checkOut: "" });
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (r?.qrToken) QRCode.toDataURL(`${location.origin}/verifikasi/${r.qrToken}`, { margin: 1, width: 360, color: { dark: "#1f3d2b", light: "#ffffff" } }).then(setQr);
    if (r && actual === null) setActual(r.guestCount);
  }, [r, actual]);

  if (r === undefined) return <div className="p-8 text-center text-ink-3">Memuat…</div>;
  if (!r) return <div className="p-8 text-center text-ink-2">Reservasi tidak ditemukan di HP ini.</div>;

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setErr(""); setMsg("");
    try { await fn(); setMsg(online ? ok : `${ok} Tersimpan di HP, akan dikirim saat ada sinyal.`); setMode(""); }
    catch (e) { setErr(e instanceof LocalError ? e.message : "Gagal. Coba lagi."); }
  };
  const resendOtp = async () => {
    const res = await fetch("/api/reservations/otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) });
    setMsg(res.ok ? "OTP baru sudah dikirim ke HP pemilik." : "Gagal mengirim ulang OTP.");
  };
  const waText = encodeURIComponent(`Halo ${r.guestName}, reservasi ${r.code} di ${h?.name} tercatat: ${tanggal(r.checkIn)}–${tanggal(r.checkOut)}, ${r.guestCount} tamu, total ${rupiah(r.totalAmount)}.${r.qrToken ? ` Cek keaslian: ${typeof location !== "undefined" ? location.origin : ""}/verifikasi/${r.qrToken}` : ""}`);
  const today = isoDate(new Date());
  const step = payout ? PAYOUT_STATUS[payout.status]?.step ?? 0 : 0;

  return (
    <div>
      <PageHead title="Detail reservasi" back="/app/reservasi" right={<SyncTicks pending={r.pending} withLabel />} />
      <div className="space-y-4 px-5">
        {isNew && (
          <div className="rounded-2xl bg-moss p-4 text-forest">
            <p className="font-bold">Tamu berhasil dicatat.</p>
            <p className="text-[13px]">{r.pending ? (online ? "Sedang dikirim ke koperasi…" : "Tersimpan di HP. Akan terkirim otomatis saat sinyal kembali (centang dua).") : "Sudah terkirim ke koperasi."}</p>
          </div>
        )}
        {msg && <p role="status" className="rounded-2xl bg-moss px-4 py-3 text-[13.5px] text-forest">{msg}</p>}
        {err && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[13.5px] text-red-700">{err}</p>}
        {(r.conflict || issues.length > 0) && (
          <div className="rounded-2xl bg-sun-soft px-4 py-3 text-[13px] text-sun-2">
            {r.conflict && <p>{r.conflict}</p>}
            {issues.map((i) => <p key={i.id}>{i.message}</p>)}
          </div>
        )}

        <section className="card overflow-hidden">
          <div className="relative h-36">
            <img src={h?.photoUrl || "/img/p3.jpg"} alt="" className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
              <div>
                <p className="text-[12px] opacity-80">{h?.village}</p>
                <p className="text-[17px] font-bold">{h?.name}</p>
              </div>
              <StatusBadge status={r.status} />
            </div>
          </div>
          <div className="p-4">
            <p className="text-[22px] font-extrabold tracking-tight text-ink">{r.guestName}</p>
            <p className="text-[13px] text-ink-3">Kode {r.code} · {r.channel === "AGENT" ? (r.assisted ? "dicatat agen (mode terbantu)" : "tamu dari agen") : "tamu langsung"}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-[13.5px]">
              <div className="flex gap-2"><CalendarDays size={17} className="mt-0.5 text-forest-3" /><div><dt className="text-ink-3 text-[12px]">Menginap</dt><dd className="font-semibold">{tanggal(r.checkIn)} – {tanggal(r.checkOut)}</dd></div></div>
              <div className="flex gap-2"><Users size={17} className="mt-0.5 text-forest-3" /><div><dt className="text-ink-3 text-[12px]">Tamu</dt><dd className="font-semibold">{r.guestCount} orang{r.actualGuestCount != null ? ` · aktual ${r.actualGuestCount}` : ""}</dd></div></div>
              <div className="flex gap-2"><Phone size={17} className="mt-0.5 text-forest-3" /><div><dt className="text-ink-3 text-[12px]">HP tamu</dt><dd className="font-semibold">{r.guestPhone}</dd></div></div>
              <div><dt className="text-ink-3 text-[12px]">Total ({r.nights} malam)</dt><dd className="text-[17px] font-extrabold text-forest">{rupiah(r.totalAmount)}</dd></div>
            </dl>
            <a href={`https://wa.me/${r.guestPhone.replace(/^0/, "62").replace(/^\+/, "")}?text=${waText}`} target="_blank" rel="noreferrer" className="btn-ghost btn-sm mt-4 w-full">
              <MessageCircle size={16} /> Kirim konfirmasi ke WhatsApp tamu
            </a>
          </div>
        </section>

        {/* Aksi sesuai status — maksimal satu tombol utama */}
        {r.status === "PENDING_OTP" && user.role === "OWNER" && (
          <section className="card p-4">
            <p className="font-bold text-ink">Agen mencatat tamu ini atas nama Anda</p>
            <p className="mt-1 text-[13px] text-ink-2">Periksa nama, tanggal, dan jumlah tamu. Bila benar, konfirmasi di sini atau sebutkan kode OTP dari SMS ke agen.</p>
            <button className="btn-primary mt-3 w-full" onClick={() => run(() => confirmOtpLocal(r.id), "Reservasi dikonfirmasi.")}>Ya, data benar — konfirmasi</button>
            {mode === "" && <button className="btn-danger mt-2 w-full" onClick={() => { setReason("Pemilik tidak bisa menerima tamu"); setMode("cancel"); }}>Tolak tamu ini</button>}
          </section>
        )}
        {r.status === "PENDING_OTP" && user.role === "AGENT" && (
          <section className="card p-4">
            <p className="font-bold text-ink">Minta kode OTP dari pemilik</p>
            <p className="mt-1 text-[13px] text-ink-2">{r.pending ? "OTP dikirim ke pemilik begitu catatan ini terkirim ke server." : `SMS berisi 6 angka sudah dikirim ke ${h?.owner.name} (${h?.owner.phone}).`}</p>
            <div className="mt-3 flex gap-2">
              <input className="field text-center text-[20px] font-bold tracking-[0.4em]" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} placeholder="••••••" aria-label="Kode OTP" />
              <button className="btn-primary shrink-0" disabled={otp.length !== 6} onClick={() => { const code = otp; setOtp(""); run(() => confirmOtpLocal(r.id, code), "Kode OTP dikirim untuk diperiksa."); }}>Konfirmasi</button>
            </div>
            {online && !r.pending && <button className="mt-2 text-[13px] font-semibold text-forest-3 underline" onClick={resendOtp}>Kirim ulang OTP</button>}
            {mode === "" && <button className="btn-danger btn-sm mt-3 w-full" onClick={() => setMode("cancel")}>Batalkan reservasi</button>}
          </section>
        )}
        {r.status === "CONFIRMED" && mode === "" && (
          <section className="card p-4">
            <p className="font-bold text-ink">Check-in tamu</p>
            <p className="mt-1 text-[13px] text-ink-2">{isoDate(r.checkIn) > today ? `Jadwal datang ${tanggal(r.checkIn)}.` : "Tamu dijadwalkan datang hari ini."} Hitung jumlah tamu yang benar-benar datang.</p>
            <div className="mt-3 flex items-center justify-between rounded-2xl bg-mist px-2 py-2">
              <button aria-label="Kurangi" onClick={() => setActual((n) => Math.max(1, (n ?? 1) - 1))} className="grid h-10 w-10 place-items-center rounded-full bg-white text-forest"><Minus size={17} /></button>
              <span className="text-[19px] font-extrabold">{actual} orang</span>
              <button aria-label="Tambah" onClick={() => setActual((n) => (n ?? 1) + 1)} className="grid h-10 w-10 place-items-center rounded-full bg-white text-forest"><Plus size={17} /></button>
            </div>
            {h && (actual ?? 0) > h.capacity && <p className="mt-2 text-[12.5px] font-semibold text-red-700">Melebihi kapasitas {h.capacity} tamu. Tetap bisa dicatat, tetapi akan ditinjau petugas mutu.</p>}
            <button className="btn-primary mt-3 w-full" onClick={() => run(() => checkInLocal(r.id, actual ?? r.guestCount), "Tamu sudah check-in.")}>Check-in sekarang</button>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button className="btn-ghost btn-sm" onClick={() => { setEdit({ guestCount: r.guestCount, checkIn: isoDate(r.checkIn), checkOut: isoDate(r.checkOut) }); setMode("edit"); }}>Ubah data</button>
              <button className="btn-danger btn-sm" onClick={() => setMode("cancel")}>Batalkan</button>
            </div>
          </section>
        )}
        {mode === "edit" && (
          <section className="card space-y-3 p-4">
            <p className="font-bold text-ink">Ubah reservasi</p>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="label" htmlFor="eci">Datang</label><input id="eci" type="date" className="field" value={edit.checkIn} onChange={(e) => setEdit({ ...edit, checkIn: e.target.value })} /></div>
              <div><label className="label" htmlFor="eco">Pulang</label><input id="eco" type="date" className="field" value={edit.checkOut} onChange={(e) => setEdit({ ...edit, checkOut: e.target.value })} /></div>
            </div>
            <div><label className="label" htmlFor="egc">Jumlah tamu</label><input id="egc" type="number" min={1} className="field" value={edit.guestCount} onChange={(e) => setEdit({ ...edit, guestCount: Number(e.target.value) })} /></div>
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-ghost" onClick={() => setMode("")}>Batal</button>
              <button className="btn-primary" onClick={() => run(() => updateLocal(r.id, edit), "Perubahan disimpan.")}>Simpan perubahan</button>
            </div>
          </section>
        )}
        {mode === "cancel" && (
          <section className="card space-y-3 p-4">
            <p className="font-bold text-ink">Batalkan reservasi?</p>
            <label className="label" htmlFor="alasan">Alasan</label>
            <select id="alasan" className="field" value={reason} onChange={(e) => setReason(e.target.value)}>
              <option>Tamu membatalkan</option><option>Salah catat</option><option>Kamar tidak tersedia</option><option>Pemilik tidak bisa menerima tamu</option><option>Cuaca / bencana</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-ghost" onClick={() => setMode("")}>Tidak jadi</button>
              <button className="btn-danger" onClick={() => run(() => cancelLocal(r.id, reason), "Reservasi dibatalkan.")}>Ya, batalkan</button>
            </div>
          </section>
        )}
        {r.status === "CHECKED_IN" && (
          <section className="card p-4">
            <p className="font-bold text-ink">Check-out tamu</p>
            <p className="mt-1 text-[13px] text-ink-2">Check-out otomatis membuat tagihan pembayaran ke pemilik sebesar {rupiah(r.totalAmount - r.commission)} (setelah komisi).</p>
            <button className="btn-sun mt-3 w-full" onClick={() => run(() => checkOutLocal(r.id), "Tamu sudah check-out. Pembayaran diproses koperasi.")}>Check-out sekarang</button>
          </section>
        )}
        {r.status === "CHECKED_OUT" && (
          <section className="card p-4">
            <div className="flex items-center justify-between">
              <p className="font-bold text-ink">Pembayaran ke pemilik</p>
              {payout && <PayoutBadge status={payout.status} />}
            </div>
            {!payout ? (
              <p className="mt-1 text-[13px] text-ink-2">Tagihan dibuat setelah catatan check-out terkirim ke koperasi.</p>
            ) : (
              <ol className="mt-3 space-y-2.5">
                {[
                  { s: 1, l: "Tamu check-out, tagihan dibuat", t: payout.checkoutAt },
                  { s: 2, l: "Disetujui staf keuangan", t: payout.approved1At },
                  { s: 3, l: "Disetujui kepala keuangan", t: payout.approved2At },
                  { s: 4, l: `Ditransfer ${rupiah(payout.amount)}`, t: payout.paidAt },
                ].map((x) => (
                  <li key={x.s} className="flex items-center gap-3">
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-bold ${step >= x.s ? "bg-forest text-white" : "bg-mist text-ink-3 ring-1 ring-line"}`}>{x.s}</span>
                    <span className="flex-1 text-[13.5px]">{x.l}</span>
                    <span className="text-[12px] text-ink-3">{x.t ? tanggalJam(x.t) : "—"}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}

        {qr && r.status !== "CANCELLED" && (
          <section className="card flex items-center gap-4 p-4">
            <img src={qr} alt={`QR reservasi ${r.code}`} className="h-28 w-28 rounded-xl ring-1 ring-line" />
            <div>
              <p className="font-bold text-ink">QR ketertelusuran</p>
              <p className="mt-1 text-[13px] text-ink-2">Tunjukkan ke tamu atau petugas mutu. Dipindai untuk memastikan reservasi tercatat resmi di koperasi.</p>
            </div>
          </section>
        )}
        {!r.qrToken && <p className="text-center text-[12.5px] text-ink-3">QR muncul setelah catatan terkirim ke koperasi.</p>}
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense><Detail /></Suspense>;
}
