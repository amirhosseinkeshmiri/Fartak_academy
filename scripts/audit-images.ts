/**
 * Image Audit Script
 *
 * Scans the courses table and the public/images/courses/ directory to:
 *   1. Identify courses with NULL thumbnail_url
 *   2. Identify courses whose thumbnail_url points to a file that does not exist on disk
 *   3. Identify orphaned files on disk not referenced by any course
 *   4. Report broken references without changing database values
 *
 * Usage (from the project root):
 *   DATABASE_URL="<connection-string>" npx tsx scripts/audit-images.ts
 *
 * The script is read-only — it produces SQL output but does NOT execute it.
 */

import { readdir, access } from "fs/promises";
import { join } from "path";
import { Client } from "pg";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const COURSES_DIR = join(process.cwd(), "public", "images", "courses");
const VALID_URL_PREFIX = "/images/courses/";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
type CourseRow = {
  id: string;
  title: string;
  href: string;
  thumbnail_url: string | null;
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function bold(s: string) { return `\x1b[1m${s}\x1b[0m`; }
function red(s: string)  { return `\x1b[31m${s}\x1b[0m`; }
function grn(s: string)  { return `\x1b[32m${s}\x1b[0m`; }
function yel(s: string)  { return `\x1b[33m${s}\x1b[0m`; }

async function fileExists(path: string): Promise<boolean> {
  try { await access(path); return true; }
  catch { return false; }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error(red("ERROR: DATABASE_URL is not set."));
    console.error("Run with: DATABASE_URL=<connection-string> npx tsx scripts/audit-images.ts");
    process.exit(1);
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  await client.query("BEGIN TRANSACTION READ ONLY");

  // 1. Fetch all courses from the DB
  const { rows: courses } = await client.query<CourseRow>(
    `SELECT id, title, href, thumbnail_url FROM courses ORDER BY title`
  );

  // 2. List all regular files in the courses image directory (no recursion)
  const filesOnDisk = new Set<string>();
  try {
    const entries = await readdir(COURSES_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile()) filesOnDisk.add(entry.name);
    }
  } catch {
    console.error(red(`Cannot read directory: ${COURSES_DIR}`));
    await client.end();
    process.exit(1);
  }

  // 3. Classify every course
  const nullRows:    CourseRow[] = [];
  const invalidRows: CourseRow[] = []; // wrong prefix or external URL
  const missingRows: CourseRow[] = []; // right prefix but file absent on disk
  const validRows:   CourseRow[] = [];
  const referencedFiles = new Set<string>();

  for (const course of courses) {
    if (!course.thumbnail_url) {
      nullRows.push(course);
      continue;
    }

    if (!course.thumbnail_url.startsWith(VALID_URL_PREFIX)) {
      invalidRows.push(course);
      continue;
    }

    const filename = course.thumbnail_url.slice(VALID_URL_PREFIX.length);
    referencedFiles.add(filename);

    const exists = await fileExists(join(COURSES_DIR, filename));
    if (exists) {
      validRows.push(course);
    } else {
      missingRows.push(course);
    }
  }

  // 4. Find orphaned files
  const orphans: string[] = [];
  for (const file of filesOnDisk) {
    if (!referencedFiles.has(file)) orphans.push(file);
  }

  await client.query("COMMIT");
  await client.end();

  // ---------------------------------------------------------------------------
  // Report
  // ---------------------------------------------------------------------------
  console.log("\n" + bold("═══════════════════════════════════════════════════"));
  console.log(bold("  FARTAK EDU — COURSE IMAGE AUDIT REPORT"));
  console.log(bold("═══════════════════════════════════════════════════\n"));

  const total = courses.length;
  console.log(`  Total courses   : ${bold(String(total))}`);
  console.log(`  ${grn("✓")} Valid image    : ${grn(String(validRows.length))}`);
  console.log(`  ${yel("○")} NULL image     : ${yel(String(nullRows.length))}`);
  console.log(`  ${red("✗")} Invalid prefix : ${red(String(invalidRows.length))}`);
  console.log(`  ${red("✗")} File missing   : ${red(String(missingRows.length))}`);
  console.log(`  ${yel("~")} Orphaned files : ${yel(String(orphans.length))}`);
  console.log();

  // --- NULL images -----------------------------------------------------------
  if (nullRows.length > 0) {
    console.log(bold("── Courses with NULL thumbnail_url ──────────────────"));
    for (const c of nullRows) {
      console.log(`  ${yel("○")} [${c.id}] ${c.title}`);
      console.log(`       href: ${c.href}`);
    }
    console.log();
    console.log("  These courses show the placeholder image. No action needed");
    console.log("  unless you want to add images. Upload via Admin → Edit course.");
    console.log();
  }

  // --- Invalid prefix --------------------------------------------------------
  if (invalidRows.length > 0) {
    console.log(bold("── Courses with invalid thumbnail_url prefix ────────"));
    for (const c of invalidRows) {
      console.log(`  ${red("✗")} [${c.id}] ${c.title}`);
      console.log(`       thumbnail_url: ${c.thumbnail_url}`);
    }
    console.log();
  }

  // --- Missing files ---------------------------------------------------------
  if (missingRows.length > 0) {
    console.log(bold("── Courses whose image file is absent from disk ─────"));
    for (const c of missingRows) {
      console.log(`  ${red("✗")} [${c.id}] ${c.title}`);
      console.log(`       thumbnail_url: ${c.thumbnail_url}`);
    }
    console.log();
  }

  // --- Orphaned files --------------------------------------------------------
  if (orphans.length > 0) {
    console.log(bold("── Orphaned files (not referenced by any course) ────"));
    console.log("  Review manually before deleting — some may be used by sign_href.");
    for (const f of orphans) {
      console.log(`  ${yel("~")} public/images/courses/${f}`);
    }
    console.log();
  }

  const brokenRows = [...invalidRows, ...missingRows];
  if (brokenRows.length > 0) {
    console.log(bold("── Required manual action ─────"));
    console.log("  Restore each missing file from the matching storage backup,");
    console.log("  or upload a verified replacement through the admin course form.");
    console.log("  Database references are intentionally left unchanged.");
    console.log();
  }

  const exitCode = brokenRows.length > 0 ? 1 : 0;
  if (exitCode === 0) {
    console.log(grn("All courses have valid image references. No fixes needed.\n"));
  }
  process.exit(exitCode);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
