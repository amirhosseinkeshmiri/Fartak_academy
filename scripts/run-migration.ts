/**
 * Migration runner
 *
 * Applies a single .sql file from the migrations/ directory against the database
 * pointed to by DATABASE_URL (loaded from .env.local when not already set).
 *
 * Usage (from the project root):
 *   npx tsx scripts/run-migration.ts 006_blog.sql
 */

import { readFileSync } from "fs";
import { join } from "path";
import { Client } from "pg";

// ---------------------------------------------------------------------------
// Load .env.local so the script works without a manually-set DATABASE_URL
// ---------------------------------------------------------------------------
try {
  const raw = readFileSync(join(process.cwd(), ".env.local"), "utf-8");
  for (const line of raw.split("\n")) {
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !process.env[key]) process.env[key] = val;
  }
} catch {
  // .env.local not found — rely on DATABASE_URL being set externally.
}

async function main() {
  const fileArg = process.argv[2];
  if (!fileArg) {
    console.error("Usage: npx tsx scripts/run-migration.ts <file.sql>");
    process.exit(1);
  }
  if (!process.env.DATABASE_URL) {
    console.error("Missing DATABASE_URL (set it or add it to .env.local).");
    process.exit(1);
  }

  const sqlPath = join(process.cwd(), "migrations", fileArg);
  const sql = readFileSync(sqlPath, "utf-8");

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query(sql);
    await client.query("COMMIT");
    console.log(`✓ Applied migration: ${fileArg}`);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(`✗ Migration failed (rolled back): ${fileArg}`);
    console.error(err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

main();
