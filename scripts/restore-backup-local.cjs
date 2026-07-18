#!/usr/bin/env node

// Restores a custom-format backup into a new, local-only analysis database.
// It never drops, cleans, or overwrites an existing database.

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

const archive = path.resolve(option("archive", "backup2.backup"));
const database = option("database", "fartak_backup_analysis");
const host = option("host", "127.0.0.1");
const port = option("port", "5432");
const user = option("user", "postgres");
const pgBin = process.env.PG_BIN ? path.resolve(process.env.PG_BIN) : "";
const executable = (name) =>
  pgBin ? path.join(pgBin, process.platform === "win32" ? `${name}.exe` : name) : name;

if (!fs.existsSync(archive)) {
  console.error(`Backup not found: ${archive}`);
  process.exit(1);
}
if (!["127.0.0.1", "localhost", "::1"].includes(host)) {
  console.error("Refusing restore: --host must be local.");
  process.exit(1);
}
if (!/^fartak_backup_[a-z0-9_]+$/i.test(database)) {
  console.error("Refusing restore: database name must start with fartak_backup_.");
  process.exit(1);
}

function run(command, args) {
  return spawnSync(command, args, {
    stdio: "inherit",
    windowsHide: true,
    env: process.env,
  });
}

const connectionArgs = ["--host", host, "--port", port, "--username", user];
const create = run(executable("createdb"), [
  ...connectionArgs,
  "--encoding=UTF8",
  database,
]);
if (create.status !== 0) {
  console.error(
    "Database creation failed. No existing database was dropped or overwritten.",
  );
  process.exit(create.status || 1);
}

const restore = run(executable("pg_restore"), [
  ...connectionArgs,
  "--dbname",
  database,
  "--exit-on-error",
  "--no-owner",
  "--no-privileges",
  archive,
]);
if (restore.status !== 0) {
  console.error(
    `Restore failed. The partial local database ${database} was retained for inspection.`,
  );
  process.exit(restore.status || 1);
}

console.log(`Restored read-only analysis source into local database: ${database}`);

