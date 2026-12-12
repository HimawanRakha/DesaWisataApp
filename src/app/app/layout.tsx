import type { Metadata } from "next";
import AppShell from "./AppShell";

export const metadata: Metadata = { title: "Aplikasi homestay" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
