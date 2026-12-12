import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { COOKIE, homeFor, signSession } from "@/lib/auth";
import { audit } from "@/lib/audit";
import type { Role } from "@/lib/constants";

export async function POST(req: Request) {
  const { email, password } = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
  const user = email ? await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } }) : null;
  if (!user || !user.active || !(await bcrypt.compare(password || "", user.passwordHash)))
    return Response.json({ error: "Email atau kata sandi salah." }, { status: 401 });
  const role = user.role as Role;
  const token = await signSession({ uid: user.id, name: user.name, role, email: user.email, financeLevel: user.financeLevel, kecamatanId: user.kecamatanId });
  await audit({ actorId: user.id, action: "auth.login", entity: "User", entityId: user.id });
  const res = Response.json({
    user: { id: user.id, name: user.name, role, email: user.email, phone: user.phone, kecamatanId: user.kecamatanId },
    redirect: homeFor(role),
  });
  res.headers.append("Set-Cookie", `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}${process.env.NODE_ENV === "production" && process.env.SECURE_COOKIE === "1" ? "; Secure" : ""}`);
  return res;
}
