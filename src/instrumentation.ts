/** Server Vercel berjalan di UTC; samakan dengan WIB agar "hari ini" dan jam yang ditampilkan benar. */
export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") process.env.TZ = "Asia/Jakarta";
}
