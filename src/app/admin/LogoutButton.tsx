"use client";
export default function LogoutButton() {
  return (
    <button className="w-full rounded-xl px-3 py-2.5 text-left text-[14px] text-white/70 hover:bg-white/10 hover:text-white"
      onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); window.location.href = "/masuk"; }}>
      Keluar
    </button>
  );
}
