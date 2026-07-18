// Plain-Node migration runner (no tsx needed).
// Usage: DATABASE_URL="..." node scripts/run-migration.cjs 019_production_schema_recovery.sql
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");

(async () => {
  const file = process.argv[2];
  if (!file) { console.error("Usage: node scripts/run-migration.cjs <file.sql>"); process.exit(1); }
  if (path.basename(file) !== file || !/^\d{3}_[a-z0-9_]+\.sql$/i.test(file)) {
    console.error("Migration must be a filename from the migrations directory.");
    process.exit(1);
  }
  if (!process.env.DATABASE_URL) {
    console.error("Missing DATABASE_URL. It is not loaded from .env.local automatically.");
    process.exit(1);
  }

  const migrationPath = path.join(process.cwd(), "migrations", file);
  if (!fs.existsSync(migrationPath)) {
    console.error("Migration not found: " + file);
    process.exit(1);
  }

  const sql = fs.readFileSync(migrationPath, "utf-8");
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    // Each migration is sent as one PostgreSQL query. Files that include
    // BEGIN/COMMIT retain their own transaction boundary; files that do not are
    // executed as one implicit transaction by PostgreSQL.
    await client.query(sql);
    console.log("Applied migration: " + file);
  } catch (e) {
    console.error("Migration failed: " + file);
    console.error(e);
    process.exit(1);
  } finally {
    await client.end();
  }
})();
