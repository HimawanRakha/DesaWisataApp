import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminHead, Flash } from "../../ui";
import InspectionForm from "./InspectionForm";

export default async function Page({ searchParams }: { searchParams: Promise<{ homestay?: string; error?: string }> }) {
  await requirePage(["ADMIN", "INSPECTOR"]);
  const sp = await searchParams;
  const homestays = await prisma.homestay.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true, capacity: true, rooms: true }, orderBy: { name: "asc" } });
  return (
    <div className="max-w-2xl">
      <Flash error={sp.error} />
      <AdminHead title="Inspeksi baru" desc="Isi di lokasi. Skor di bawah 75 atau tamu melebihi kapasitas membuat hasil tidak patuh." />
      <InspectionForm homestays={homestays} selected={sp.homestay} />
    </div>
  );
}
