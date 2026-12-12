import { apiError } from "@/lib/auth";
import { createBooking, type BookingInput } from "@/lib/bookings";

/** Pesanan wisatawan (publik, tanpa login). */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as BookingInput | null;
  if (!body || typeof body !== "object") return Response.json({ error: "Data pesanan tidak valid." }, { status: 400 });
  try {
    const b = await createBooking(body);
    return Response.json({ token: b.token }, { status: 201 });
  } catch (e) {
    return apiError(e);
  }
}
