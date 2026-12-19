import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

import { env } from "./env";

function resolveSqliteUrl(rawUrl: string): string {
  const filePath = rawUrl.startsWith("file:") ? rawUrl.slice(5) : rawUrl;
  const absolutePath = path.isAbsolute(filePath)
    ? filePath
    : path.resolve(process.cwd(), filePath);

  fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
  return `file:${absolutePath}`;
}

const adapter = new PrismaBetterSqlite3({
  url: resolveSqliteUrl(env.DATABASE_URL),
});

const globalForPrisma = global as unknown as {
  arcmonoPrisma?: PrismaClient;
};

const cachedPrisma = globalForPrisma.arcmonoPrisma;
const prisma =
  cachedPrisma && "audioClip" in cachedPrisma
    ? cachedPrisma
    : new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.arcmonoPrisma = prisma;
}

export { prisma };
