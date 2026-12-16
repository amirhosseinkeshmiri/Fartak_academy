#!/usr/bin/env node

/**
 * Read-only LMS private-storage inventory.
 *
 * This script compares regular files below <root>/lms with database references.
 * It never deletes or changes either side. Run it only against an explicitly
 * approved non-production database and its matching private-storage snapshot.
 */
const { readdir } = require("node:fs/promises");
const { join, relative, sep } = require("node:path");
const pg = require("pg");

const databaseUrl = process.env.DATABASE_URL?.trim();
const privateRoot =
  process.env.FARTAK_PRIVATE_STORAGE_DIR || join(process.cwd(), "private-storage");

if (!databaseUrl) {
  console.log("SKIP: DATABASE_URL is unavailable; no orphan comparison ran.");
  process.exit(0);
}
if (process.env.LMS_STORAGE_AUDIT_CONFIRM !== "I_UNDERSTAND_NON_PRODUCTION") {
  console.error(
    "Refusing database access. Set LMS_STORAGE_AUDIT_CONFIRM=I_UNDERSTAND_NON_PRODUCTION only for an approved non-production snapshot.",
  );
  process.exit(2);
}

const target = new URL(databaseUrl);
const identity = `${target.hostname}/${target.pathname}`.toLowerCase();
if (["prod", "production", "runflare", "fartakacademy.com"].some((word) => identity.includes(word))) {
  console.error("Refusing a database target that appears to be production.");
  process.exit(2);
}

async function listFiles(directory) {
  const files = [];
  async function visit(current) {
    let entries;
    try {
      entries = await readdir(current, { withFileTypes: true });
    } catch (error) {
      if (error?.code === "ENOENT") return;
      throw error;
    }
    for (const entry of entries) {
      const absolute = join(current, entry.name);
      if (entry.isDirectory()) await visit(absolute);
      else if (entry.isFile()) files.push(relative(directory, absolute).split(sep).join("/"));
    }
  }
  await visit(directory);
  return files;
}

function fileKeyFromUrl(url) {
  if (!url) return null;
  const prefixes = [
    ["/api/lms/submissions/files/", "submissions/"],
    ["/api/lms/chat/files/", "chat/"],
    ["/lms/files/", "files/"],
  ];
  for (const [prefix, storagePrefix] of prefixes) {
    if (url.startsWith(prefix)) {
      const name = decodeURIComponent(url.slice(prefix.length));
      if (name && !name.includes("/") && !name.includes("\\") && name !== "..") {
        return `${storagePrefix}${name}`;
      }
    }
  }
  return null;
}

async function main() {
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query("BEGIN READ ONLY");
    const [chapterFiles, taskFiles, submissions, revisions, chatMessages] =
      await Promise.all([
        client.query("SELECT url FROM lms_chapter_files"),
        client.query("SELECT storage_key FROM lms_task_files"),
        client.query("SELECT file_url FROM lms_task_submissions WHERE file_url IS NOT NULL"),
        client.query(
          "SELECT storage_key FROM lms_task_submission_revisions WHERE storage_key IS NOT NULL",
        ),
        client.query("SELECT file_url FROM lms_chat_messages WHERE file_url IS NOT NULL"),
      ]);

    const referenced = new Set();
    for (const row of chapterFiles.rows) {
      const key = fileKeyFromUrl(row.url);
      if (key) referenced.add(key);
    }
    for (const row of taskFiles.rows) referenced.add(row.storage_key);
    for (const row of submissions.rows) {
      const key = fileKeyFromUrl(row.file_url);
      if (key) referenced.add(key);
    }
    for (const row of revisions.rows) referenced.add(row.storage_key);
    for (const row of chatMessages.rows) {
      const key = fileKeyFromUrl(row.file_url);
      if (key) referenced.add(key);
    }

    const storageDirectory = join(privateRoot, "lms");
    const diskFiles = await listFiles(storageDirectory);
    const ignoredPrefixes = [".tmp/", ".trash/"];
    const candidates = diskFiles.filter(
      (key) => !ignoredPrefixes.some((prefix) => key.startsWith(prefix)),
    );
    const orphanCandidates = candidates.filter((key) => !referenced.has(key));
    const missingFiles = [...referenced].filter((key) => !candidates.includes(key));

    console.log(JSON.stringify({
      mode: "read-only",
      storageRoot: "<configured-private-storage>/lms",
      filesOnDisk: candidates.length,
      referencedFiles: referenced.size,
      orphanCandidates,
      missingFiles,
      note: "Review manually. This command never deletes files.",
    }, null, 2));
    await client.query("ROLLBACK");
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(`LMS storage audit failed: ${error?.code || error?.name || "unknown"}`);
  process.exitCode = 1;
});
