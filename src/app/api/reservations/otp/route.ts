import { prisma } from "@/lib/db";
import { apiError, requireApi } from "@/lib/auth";
import { resendOtp } from "@/lib/reservations";

export async function POST(req: Request) {
  try {
    const s = await requireApi(["AGENT", "OWNER"]);
    const { id } = (await req.json()) as { id: string };
    await prisma.$transaction((tx) => resendOtp(tx, s, id));
    return Response.json({ ok: true });
  } catch (e) {
    return apiError(e);
  }
}
