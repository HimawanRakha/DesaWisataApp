"use server";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { HttpError, requireApi } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { approvePayout, importBankCsv, markPaid } from "@/lib/payouts";
import { CHECKLIST, FACILITIES, type Role } from "@/lib/constants";

const back = (path: string, msg: { ok?: string; error?: string }): never => {
  const q = new URLSearchParams(msg as Record<string, string>).toString();
  redirect(`${path}${path.includes("?") ? "&" : "?"}${q}`);
};

async function guard<T>(path: string, fn: () => Promise<T>) {
  try {
    return await fn();
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: string }).digest).startsWith("NEXT_REDIRECT")) throw e;
    back(path, { error: e instanceof HttpError || e instanceof Error ? e.message : "Terjadi kesalahan." });
  }
}

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string) => Number(f.get(k) ?? 0);

/* ---------- F01 Homestay ---------- */
export async function saveHomestay(form: FormData) {
  const id = str(form, "id");
  const path = id ? `/admin/homestay/${id}` : "/admin/homestay/baru";
  await guard(path, async () => {
    const s = await requireApi(["ADMIN"]);
    const data = {
      name: str(form, "name"), ownerId: str(form, "ownerId"), kecamatanId: str(form, "kecamatanId"), village: str(form, "village"),
      address: str(form, "address"), lat: num(form, "lat"), lng: num(form, "lng"), rooms: num(form, "rooms"), capacity: num(form, "capacity"),
      roomClass: str(form, "roomClass"), description: str(form, "description"), photoUrl: str(form, "photoUrl") || null,
      facilities: JSON.stringify(Object.keys(FACILITIES).filter((k) => form.get(`f_${k}`))),
    };
    if (!data.name || !data.ownerId || !data.kecamatanId) throw new Error("Nama, pemilik, dan kecamatan wajib diisi.");
    if (data.rooms < 1 || data.capacity < 1) throw new Error("Jumlah kamar dan kapasitas minimal 1.");
    if (data.capacity > data.rooms * 4) throw new Error("Kapasitas tidak wajar: maksimal 4 tamu per kamar.");
    if (id) {
      const old = await prisma.homestay.findUniqueOrThrow({ where: { id } });
      await prisma.homestay.update({ where: { id }, data: { ...data, version: { increment: 1 }, capacityVerified: old.capacity === data.capacity ? old.capacityVerified : false } });
      await audit({ actorId: s.uid, action: "homestay.update", entity: "Homestay", entityId: id, data });
    } else {
      const k = await prisma.kecamatan.findUniqueOrThrow({ where: { id: data.kecamatanId } });
      const count = await prisma.homestay.count();
      const h = await prisma.homestay.create({ data: { ...data, code: `${k.code}-${String(count + 1).padStart(3, "0")}` } });
      await audit({ actorId: s.uid, action: "homestay.create", entity: "Homestay", entityId: h.id, data });
    }
    revalidatePath("/admin/homestay");
  });
  back("/admin/homestay", { ok: id ? "Data homestay diperbarui." : "Homestay baru terdaftar." });
}

export async function setHomestayStatus(form: FormData) {
  const id = str(form, "id");
  await guard(`/admin/homestay/${id}`, async () => {
    const s = await requireApi(["ADMIN"]);
    const status = str(form, "status");
    await prisma.homestay.update({ where: { id }, data: { status } });
    await audit({ actorId: s.uid, action: `homestay.${status === "ACTIVE" ? "activate" : "suspend"}`, entity: "Homestay", entityId: id });
  });
  back(`/admin/homestay/${id}`, { ok: "Status homestay diperbarui." });
}

/* ---------- F06 Pembayaran ---------- */
export async function approvePayoutAction(id: string) {
  await guard("/admin/pembayaran", async () => {
    const s = await requireApi(["FINANCE", "ADMIN"]);
    await approvePayout(s, id);
  });
  revalidatePath("/admin/pembayaran");
  back("/admin/pembayaran", { ok: "Pembayaran disetujui." });
}

export async function markPaidAction(form: FormData) {
  let n = 0;
  await guard("/admin/pembayaran", async () => {
    const s = await requireApi(["FINANCE", "ADMIN"]);
    const ids = form.getAll("ids").map(String);
    if (!ids.length) throw new Error("Pilih minimal satu pembayaran yang siap ditransfer.");
    n = await markPaid(s, ids);
  });
  revalidatePath("/admin/pembayaran");
  back("/admin/pembayaran", { ok: `${n} pembayaran ditandai sudah ditransfer. SMS terkirim ke pemilik.` });
}

export async function importBankAction(form: FormData) {
  let r = { batch: "", matched: 0, mismatch: 0, unmatched: 0 };
  await guard("/admin/rekonsiliasi", async () => {
    const s = await requireApi(["FINANCE", "ADMIN"]);
    const file = form.get("file");
    let csv = str(form, "csv");
    if (file && typeof file === "object" && "text" in file && (file as File).size > 0) csv = await (file as File).text();
    if (!csv) throw new Error("Unggah file CSV mutasi bank atau tempel isinya.");
    r = await importBankCsv(s, csv);
  });
  revalidatePath("/admin/rekonsiliasi");
  back("/admin/rekonsiliasi", { ok: `Batch ${r.batch}: ${r.matched} cocok, ${r.mismatch} selisih nominal, ${r.unmatched} tidak dikenal.` });
}

/* ---------- F07 Tarif ---------- */
export async function saveTariffAction(form: FormData) {
  let v = 0;
  await guard("/admin/tarif", async () => {
    const s = await requireApi(["ADMIN"]);
    const last = await prisma.tariffConfig.findFirst({ orderBy: { version: "desc" } });
    v = (last?.version ?? 0) + 1;
    const basePrices = { STANDAR: num(form, "b_STANDAR"), MENENGAH: num(form, "b_MENENGAH"), PREMIUM: num(form, "b_PREMIUM") };
    const seasonFactors = { LOW: num(form, "s_LOW"), NORMAL: num(form, "s_NORMAL"), HIGH: num(form, "s_HIGH") };
    const facilityAddons = Object.fromEntries(Object.keys(FACILITIES).map((k) => [k, num(form, `a_${k}`)]));
    if (Object.values(basePrices).some((x) => x < 50000)) throw new Error("Harga dasar minimal Rp50.000.");
    if (Object.values(seasonFactors).some((x) => x <= 0 || x > 3)) throw new Error("Faktor musim harus antara 0 dan 3.");
    const approvedBy = str(form, "approvedBy");
    if (!approvedBy) throw new Error("Isi dasar pengesahan (mis. notulen forum pengelola). Formula tarif hanya berlaku setelah disahkan forum.");
    await prisma.$transaction([
      prisma.tariffConfig.updateMany({ data: { active: false } }),
      prisma.tariffConfig.create({
        data: {
          version: v, active: true, approvedBy, note: str(form, "note") || null,
          basePrices: JSON.stringify(basePrices), seasonFactors: JSON.stringify(seasonFactors), facilityAddons: JSON.stringify(facilityAddons),
          commissionPct: num(form, "commissionPct"), assistedFee: num(form, "assistedFee"),
        },
      }),
    ]);
    await audit({ actorId: s.uid, action: "tariff.activate", entity: "TariffConfig", entityId: `v${v}`, data: { basePrices, seasonFactors, facilityAddons } });
  });
  revalidatePath("/admin/tarif");
  back("/admin/tarif", { ok: `Formula tarif versi ${v} aktif. Perangkat menerima formula baru saat sinkron berikutnya.` });
}

/* ---------- F08 Inspeksi ---------- */
export async function saveInspectionAction(form: FormData) {
  const homestayId = str(form, "homestayId");
  await guard(`/admin/inspeksi/baru?homestay=${homestayId}`, async () => {
    const s = await requireApi(["INSPECTOR", "ADMIN"]);
    const h = await prisma.homestay.findUniqueOrThrow({ where: { id: homestayId } });
    const checklist = CHECKLIST.map((c) => ({ key: c.key, ok: form.get(`c_${c.key}`) === "on" }));
    const observedGuests = num(form, "observedGuests");
    const observedBeds = num(form, "observedBeds");
    const capOk = observedGuests <= h.capacity;
    checklist[0].ok = checklist[0].ok && capOk;
    const score = Math.round((checklist.filter((c) => c.ok).length / checklist.length) * 100);
    const compliant = capOk && checklist[0].ok && score >= 75;
    if (s.uid === h.ownerId) throw new Error("Pemisahan tugas: pemilik tidak boleh menginspeksi homestay sendiri.");
    const ins = await prisma.inspection.create({
      data: {
        homestayId, inspectorId: s.uid, checklist: JSON.stringify(checklist), observedGuests, observedBeds, compliant, score,
        notes: str(form, "notes") || null, lat: form.get("lat") ? num(form, "lat") : null, lng: form.get("lng") ? num(form, "lng") : null,
      },
    });
    if (form.get("verifyCapacity") === "on" && compliant) await prisma.homestay.update({ where: { id: homestayId }, data: { capacityVerified: true } });
    await audit({ actorId: s.uid, action: "inspection.create", entity: "Inspection", entityId: ins.id, data: { homestay: h.code, compliant, score } });
  });
  revalidatePath("/admin/inspeksi");
  back("/admin/inspeksi", { ok: "Hasil inspeksi tersimpan." });
}

/* ---------- Pengguna & pengaturan ---------- */
export async function createUserAction(form: FormData) {
  await guard("/admin/pengguna", async () => {
    const s = await requireApi(["ADMIN"]);
    const role = str(form, "role") as Role;
    const email = str(form, "email").toLowerCase();
    if (!email || !str(form, "name")) throw new Error("Nama dan email wajib diisi.");
    if ((role === "OWNER" || role === "AGENT") && !str(form, "kecamatanId")) throw new Error("Pemilik dan agen wajib punya kecamatan.");
    if (await prisma.user.findUnique({ where: { email } })) throw new Error("Email sudah dipakai.");
    const pw = str(form, "password") || "demo123";
    if (pw.length < 6) throw new Error("Kata sandi minimal 6 karakter.");
    const u = await prisma.user.create({
      data: { name: str(form, "name"), email, phone: str(form, "phone"), role, kecamatanId: str(form, "kecamatanId") || null, financeLevel: num(form, "financeLevel") || 1, passwordHash: await bcrypt.hash(pw, 10) },
    });
    await audit({ actorId: s.uid, action: "user.create", entity: "User", entityId: u.id, data: { email, role } });
  });
  revalidatePath("/admin/pengguna");
  back("/admin/pengguna", { ok: "Pengguna ditambahkan." });
}

export async function toggleUserAction(form: FormData) {
  await guard("/admin/pengguna", async () => {
    const s = await requireApi(["ADMIN"]);
    const id = str(form, "id");
    if (id === s.uid) throw new Error("Anda tidak dapat menonaktifkan akun sendiri.");
    const u = await prisma.user.findUniqueOrThrow({ where: { id } });
    await prisma.user.update({ where: { id }, data: { active: !u.active } });
    await audit({ actorId: s.uid, action: u.active ? "user.deactivate" : "user.activate", entity: "User", entityId: id });
  });
  revalidatePath("/admin/pengguna");
  back("/admin/pengguna", { ok: "Status pengguna diperbarui." });
}

export async function saveSettingsAction(form: FormData) {
  await guard("/admin", async () => {
    const s = await requireApi(["ADMIN"]);
    for (const key of ["monthlyOperatingCost", "manualCostPerTx", "agentIncomeBaseline30d", "agentCommissionSharePct"]) {
      const v = form.get(key);
      if (v !== null && v !== "") await prisma.appSetting.upsert({ where: { key }, create: { key, value: String(Number(v)) }, update: { value: String(Number(v)) } });
    }
    await audit({ actorId: s.uid, action: "settings.update", entity: "AppSetting", entityId: "guardrail" });
  });
  revalidatePath("/admin");
  back("/admin", { ok: "Parameter guardrail disimpan." });
}
