import dotenv from "dotenv";
import { createClient } from "@libsql/client";

dotenv.config({ path: ".env.local" });

async function main() {
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url) throw new Error("TURSO_DATABASE_URL is required.");
  const client = createClient({ url, authToken });
  await client.executeMultiple(`
    DELETE FROM allocations;
    DELETE FROM refunds;
    DELETE FROM payments;
    DELETE FROM charges;
    DELETE FROM transactions;
    DELETE FROM coverages;
    DELETE FROM policies;
    DELETE FROM emails;
    DELETE FROM integration_events;
    DELETE FROM users;
    DELETE FROM customers;
    DELETE FROM app_meta;
  `);
  const { getDb, policies } = await import("../src/db");
  const db = await getDb();
  const rows = await db.select().from(policies);
  console.log(`reseeded ${rows.length} policies`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
