"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Building2, CalendarCheck, Wallet, Scale, Calculator, ClipboardCheck, Mountain, MessageSquare, ScrollText, Users } from "lucide-react";

const ITEMS = [
  { href: "/admin", label: "Dashboard MOV", icon: BarChart3, roles: ["ADMIN", "FINANCE", "INSPECTOR"] },
  { href: "/admin/homestay", label: "Homestay", icon: Building2, roles: ["ADMIN", "INSPECTOR"] },
  { href: "/admin/reservasi", label: "Reservasi", icon: CalendarCheck, roles: ["ADMIN", "FINANCE", "INSPECTOR"] },
  { href: "/admin/pembayaran", label: "Pembayaran", icon: Wallet, roles: ["ADMIN", "FINANCE"] },
  { href: "/admin/rekonsiliasi", label: "Rekonsiliasi bank", icon: Scale, roles: ["ADMIN", "FINANCE"] },
  { href: "/admin/tarif", label: "Formula tarif", icon: Calculator, roles: ["ADMIN", "FINANCE"] },
  { href: "/admin/inspeksi", label: "Inspeksi mutu", icon: ClipboardCheck, roles: ["ADMIN", "INSPECTOR"] },
  { href: "/admin/kapasitas", label: "Daya dukung desa", icon: Mountain, roles: ["ADMIN", "INSPECTOR"] },
  { href: "/admin/notifikasi", label: "SMS & WhatsApp", icon: MessageSquare, roles: ["ADMIN", "FINANCE", "INSPECTOR"] },
  { href: "/admin/audit", label: "Jejak audit", icon: ScrollText, roles: ["ADMIN", "FINANCE"] },
  { href: "/admin/pengguna", label: "Pengguna", icon: Users, roles: ["ADMIN"] },
];

export default function AdminNav({ role }: { role: string }) {
  const path = usePathname();
  return (
    <nav aria-label="Menu admin" className="px-3">
      <ul className="flex gap-1 overflow-x-auto pb-2 lg:block lg:space-y-0.5 lg:overflow-visible">
        {ITEMS.filter((i) => i.roles.includes(role)).map((i) => {
          const active = i.href === "/admin" ? path === "/admin" : path.startsWith(i.href);
          const Icon = i.icon;
          return (
            <li key={i.href} className="shrink-0">
              <Link href={i.href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium ${active ? "bg-white text-forest" : "text-white/80 hover:bg-white/10 hover:text-white"}`}>
                <Icon size={18} /> {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
