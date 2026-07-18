/**
 * TypeScript migration runner.
 *
 * Usage:
 *   DATABASE_URL="..." npx tsx scripts/run-migration.ts 019_production_schema_recovery.sql
 *
 * The plain-Node scripts/run-migration.cjs runner is preferred because it
 * requires no tsx installation.
 */

import { existsSync, readFileSync } from "fs";
import { basename, join } from "path";
import { Client } from "pg";

async function main() {
  const fileArg = process.argv[2];
  if (!fileArg) {
    console.error("Usage: npx tsx scripts/run-migration.ts <file.sql>");
    process.exit(1);
  }
  if (
    basename(fileArg) !== fileArg ||
    !/^\d{3}_[a-z0-9_]+\.sql$/i.test(fileArg)
  ) {
    console.error("Migration must be a filename from the migrations directory.");
    process.exit(1);
  }
  if (!process.env.DATABASE_URL) {
    console.error("Missing DATABASE_URL. It is not loaded from .env.local automatically.");
    process.exit(1);
  }

  const sqlPath = join(process.cwd(), "migrations", fileArg);
  if (!existsSync(sqlPath)) {
    console.error(`Migration not found: ${fileArg}`);
    process.exit(1);
  }
  const sql = readFileSync(sqlPath, "utf-8");

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    // Preserve transaction boundaries declared by the SQL file itself.
    await client.query(sql);
    console.log(`Applied migration: ${fileArg}`);
  } catch (error) {
    console.error(`Migration failed: ${fileArg}`);
    console.error(error);
    process.exit(1);
  } finally {
    await client.end();
  }
}

main();
