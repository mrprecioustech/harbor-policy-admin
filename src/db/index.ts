import { createClient } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import { mkdirSync } from "node:fs";
import * as schema from "./schema";
import { SCHEMA_SQL } from "./ddl";
import { seedDemoData } from "./seed";

type HarborDb = LibSQLDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  __harborClient?: ReturnType<typeof createClient>;
  __harborDb?: HarborDb;
  __harborBootstrap?: Promise<void>;
};

function buildClient() {
  const remoteUrl = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;

  if (remoteUrl) {
    return createClient({ url: remoteUrl, authToken });
  }

  const url = process.env.DATABASE_URL || "file:./data/harbor.db";
  if (url.startsWith("file:")) {
    mkdirSync("data", { recursive: true });
  }
  return createClient({ url });
}

const client = globalForDb.__harborClient ?? buildClient();
const db = globalForDb.__harborDb ?? drizzle(client, { schema });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__harborClient = client;
  globalForDb.__harborDb = db;
}

async function bootstrap() {
  await client.executeMultiple(SCHEMA_SQL);
  await seedDemoData(db);
}

export async function getDb(): Promise<HarborDb> {
  if (!globalForDb.__harborBootstrap) {
    globalForDb.__harborBootstrap = bootstrap();
  }
  await globalForDb.__harborBootstrap;
  return db;
}

export { client as dbClient, db };
export type { HarborDb };
export * from "./schema";
