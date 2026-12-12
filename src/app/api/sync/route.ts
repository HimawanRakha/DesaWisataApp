import { apiError, requireApi } from "@/lib/auth";
import { bootstrap, processOps, type SyncOpIn } from "@/lib/sync";

export const dynamic = "force-dynamic";

/** Tarik salinan data untuk perangkat (pemilik / agen). */
export async function GET() {
  try {
    const s = await requireApi(["OWNER", "AGENT", "ADMIN"]);
    return Response.json(await bootstrap(s));
  } catch (e) {
    return apiError(e);
  }
}

/** Kirim antrian operasi dari perangkat; idempoten berdasarkan opId. */
export async function POST(req: Request) {
  try {
    const s = await requireApi(["OWNER", "AGENT", "ADMIN"]);
    const body = (await req.json()) as { deviceId?: string; ops?: SyncOpIn[] };
    const ops = Array.isArray(body.ops) ? body.ops.slice(0, 200) : [];
    const results = await processOps(s, body.deviceId || "unknown", ops);
    return Response.json({ results, data: await bootstrap(s) });
  } catch (e) {
    return apiError(e);
  }
}
