import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

import { env } from "./env";
import { jsonStoreClient } from "./json-store";

function resolveSqliteUrl(rawUrl: string | undefined): string {
  const safeUrl = rawUrl || "file:./data/arcmono.db";
  const filePath = safeUrl.startsWith("file:") ? safeUrl.slice(5) : safeUrl;
  const absolutePath = path.isAbsolute(filePath)
    ? filePath
    : path.resolve(process.cwd(), filePath);

  fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
  return `file:${absolutePath}`;
}

export function isJsonStorageEnabled(): boolean {
  return process.env.ARCMONO_STORAGE === "json";
}

function getSqlitePrisma(): PrismaClient {
  const globalForPrisma = global as unknown as {
    arcmonoPrisma?: PrismaClient;
  };
  const cachedPrisma = globalForPrisma.arcmonoPrisma;
  if (cachedPrisma && "audioClip" in cachedPrisma) {
    return cachedPrisma;
  }

  const adapter = new PrismaBetterSqlite3({
    url: resolveSqliteUrl(env.DATABASE_URL),
  });
  const client = new PrismaClient({ adapter });
  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.arcmonoPrisma = client;
  }
  return client;
}

const prisma = isJsonStorageEnabled()
  ? (jsonStoreClient as unknown as PrismaClient)
  : getSqlitePrisma();

export { prisma };
