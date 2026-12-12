import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import SwRegister from "@/components/SwRegister";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", weight: ["400", "500", "600", "700", "800"] });

export const metadata: Metadata = {
  title: { default: "DesaWisata Digital", template: "%s · DesaWisata Digital" },
  description: "Pencatatan reservasi dan pembayaran homestay koperasi DesaWisata — tetap jalan walau sinyal hilang.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#1f3d2b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={jakarta.variable}>
      <body className="antialiased">
        {children}
        <SwRegister />
      </body>
    </html>
  );
}
