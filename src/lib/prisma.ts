import { PrismaClient } from "@prisma/client";

// Supabase's default database is `postgres`. Correct the common `postgr`
// typo seen in deployed DATABASE_URL values before Prisma initializes.
const databaseUrl = process.env.DATABASE_URL;
if (databaseUrl) {
  try {
    const parsedUrl = new URL(databaseUrl);
    if (
      parsedUrl.hostname.endsWith(".pooler.supabase.com") &&
      parsedUrl.pathname === "/postgr"
    ) {
      parsedUrl.pathname = "/postgres";
      process.env.DATABASE_URL = parsedUrl.toString();
    }
  } catch {
    // Let Prisma report malformed connection strings as usual.
  }
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
