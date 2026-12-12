// Build untuk Vercel. Server Vercel tidak menyimpan file, jadi SQLite (dev.db) hanya untuk laptop;
// di Vercel aplikasi memakai PostgreSQL. Skema tetap satu: salinan Postgres dibuat dari schema.prisma.
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const url = process.env.DATABASE_URL ?? "";
const missing = [];
if (!/^postgres(ql)?:\/\//.test(url)) missing.push("DATABASE_URL (harus alamat PostgreSQL; buat lewat Vercel > Storage > Neon)");
if (!process.env.AUTH_SECRET) missing.push("AUTH_SECRET (teks acak panjang untuk menandatangani sesi login)");
if (missing.length) {
  console.error("\nBUILD DIHENTIKAN. Environment variable berikut belum diisi di Vercel:\n- " + missing.join("\n- ") + "\n");
  process.exit(1);
}

const schema = "prisma/schema.postgres.prisma";
writeFileSync(schema, readFileSync("prisma/schema.prisma", "utf8").replace('provider = "sqlite"', 'provider = "postgresql"'));

const run = (cmd, env = {}) => execSync(cmd, { stdio: "inherit", env: { ...process.env, ...env } });
run(`npx prisma generate --schema ${schema}`);
// Perubahan skema lewat koneksi langsung (bukan pooler) bila tersedia.
run(`npx prisma db push --skip-generate --schema ${schema}`, { DATABASE_URL: process.env.DATABASE_URL_UNPOOLED || url });
// Data demo hanya diisi bila database masih kosong, atau bila RESEED=1.
run("npx tsx prisma/seed.ts", { TZ: "Asia/Jakarta", ...(process.env.RESEED === "1" ? {} : { SEED_IF_EMPTY: "1" }) });
run("npx next build");
