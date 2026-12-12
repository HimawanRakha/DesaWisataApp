import { PrismaClient } from "@prisma/client";

const g = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = g.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") g.prisma = prisma;

/** Pencarian teks tanpa membedakan huruf besar/kecil. SQLite sudah begitu; PostgreSQL perlu `mode`. */
export const like = (q: string): { contains: string } =>
  /^postgres/.test(process.env.DATABASE_URL ?? "") ? ({ contains: q, mode: "insensitive" } as { contains: string }) : { contains: q };
