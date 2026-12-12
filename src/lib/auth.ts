import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "./constants";
import { prisma } from "./db";

export const COOKIE = "dw_session";
const secret = () => new TextEncoder().encode(process.env.AUTH_SECRET || "dev-secret-desawisata");

export type Session = { uid: string; name: string; role: Role; email: string; financeLevel: number; kecamatanId: string | null };

export async function signSession(s: Session) {
  return new SignJWT(s as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d") // sesi panjang: pemilik bisa bekerja offline berhari-hari
    .sign(secret());
}

export async function readToken(token?: string): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload as unknown as Session;
  } catch {
    return null;
  }
}

/** Sesi valid hanya bila akun masih ada dan aktif (akun yang dinonaktifkan langsung kehilangan akses). */
export async function getSession(): Promise<Session | null> {
  const c = await cookies();
  const s = await readToken(c.get(COOKIE)?.value);
  if (!s) return null;
  const u = await prisma.user.findUnique({ where: { id: s.uid }, select: { active: true } });
  return u?.active ? s : null;
}

export const isStaff = (r: Role) => r === "ADMIN" || r === "FINANCE" || r === "INSPECTOR";
export const homeFor = (r: Role) => (isStaff(r) ? "/admin" : "/app");

/** Untuk halaman server: wajib login dengan salah satu role. */
export async function requirePage(roles?: Role[]) {
  const s = await getSession();
  if (!s) redirect("/masuk");
  if (roles && !roles.includes(s.role)) redirect(homeFor(s.role));
  return s;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Untuk route handler / server action. */
export async function requireApi(roles?: Role[]) {
  const s = await getSession();
  if (!s) throw new HttpError(401, "Sesi berakhir. Silakan masuk lagi.");
  if (roles && !roles.includes(s.role)) throw new HttpError(403, "Anda tidak punya akses untuk aksi ini.");
  return s;
}

export function apiError(e: unknown) {
  if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
  console.error(e);
  return Response.json({ error: e instanceof Error ? e.message : "Terjadi kesalahan di server." }, { status: 500 });
}
