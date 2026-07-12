// Plain-Node migration runner (no tsx needed).
// Usage: node scripts/run-migration.cjs 006_blog.sql
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");

try {
  const raw = fs.readFileSync(path.join(process.cwd(), ".env.local"), "utf-8");
  for (const line of raw.split("\n")) {
    const i = line.indexOf("=");
    if (i === -1) continue;
    const k = line.slice(0, i).trim();
    const v = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
    if (k && !process.env[k]) process.env[k] = v;
  }
} catch {}

(async () => {
  const file = process.argv[2];
  if (!file) { console.error("Usage: node scripts/run-migration.cjs <file.sql>"); process.exit(1); }
  if (!process.env.DATABASE_URL) { console.error("Missing DATABASE_URL"); process.exit(1); }
  const sql = fs.readFileSync(path.join(process.cwd(), "migrations", file), "utf-8");
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query(sql);
    await client.query("COMMIT");
    console.log("Applied migration: " + file);
  } catch (e) {
    await client.query("ROLLBACK");
    console.error("Migration failed (rolled back): " + file);
    console.error(e);
    process.exit(1);
  } finally {
    await client.end();
  }
})();
