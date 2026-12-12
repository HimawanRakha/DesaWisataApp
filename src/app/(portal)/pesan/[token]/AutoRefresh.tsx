"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Muat ulang status tiap 15 detik selama pesanan masih diproses. */
export default function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 15_000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
