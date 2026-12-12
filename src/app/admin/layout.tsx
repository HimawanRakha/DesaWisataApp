import type { Metadata } from "next";
import { requirePage } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { Logo } from "@/components/ui";
import AdminNav from "./AdminNav";
import LogoutButton from "./LogoutButton";

export const metadata: Metadata = { title: "Web admin" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const s = await requirePage(["ADMIN", "FINANCE", "INSPECTOR"]);
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="bg-forest text-white lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-5 lg:block">
          <Logo light />
          <div className="mt-0 lg:mt-6 rounded-2xl bg-white/10 px-3.5 py-3 text-[13px] hidden lg:block">
            <p className="font-semibold">{s.name}</p>
            <p className="text-white/70">{ROLES[s.role]}{s.role === "FINANCE" ? ` · tingkat ${s.financeLevel}` : ""}</p>
          </div>
        </div>
        <AdminNav role={s.role} />
        <div className="px-5 pb-6 pt-2"><LogoutButton /></div>
      </aside>
      <main className="min-w-0 px-5 py-6 sm:px-8 lg:px-10 lg:py-8">{children}</main>
    </div>
  );
}
