/**
 * Image Audit Script
 *
 * Scans the courses table and the public/images/courses/ directory to:
 *   1. Identify courses with NULL thumbnail_url
 *   2. Identify courses whose thumbnail_url points to a file that does not exist on disk
 *   3. Identify orphaned files on disk not referenced by any course
 *   4. Generate ready-to-run SQL to fix broken references
 *
 * Usage (from the project root):
 *   DATABASE_URL="postgresql://user:pass@host:5432/db" npx tsx scripts/audit-images.ts
 *
 * The script is read-only — it produces SQL output but does NOT execute it.
 */

import { readFileSync } from "fs";
import { readdir, access } from "fs/promises";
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

  // ---------------------------------------------------------------------------
  // SQL to fix broken references
  // ---------------------------------------------------------------------------
  const brokenRows = [...invalidRows, ...missingRows];
  if (brokenRows.length > 0) {
    const ids = brokenRows.map((c) => `'${c.id}'`).join(",\n    ");
    console.log(bold("── SQL: nullify broken thumbnail_url references ─────"));
    console.log("  (Read-only report. Copy and run this SQL manually after verification.)");
    console.log();
    console.log("  -- Sets thumbnail_url = NULL for courses whose image path is invalid");
    console.log("  -- or whose file does not exist on disk. Frontend will show placeholder.");
    console.log(`  UPDATE courses`);
    console.log(`  SET    thumbnail_url = NULL`);
    console.log(`  WHERE  id IN (`);
    console.log(`    ${ids}`);
    console.log(`  );`);
    console.log();
    console.log("  -- After fixing the DB, upload replacement images via:");
    console.log("  -- Admin → Courses → [course] → Edit → Choose image");
    console.log();
  }

  // ---------------------------------------------------------------------------
  // Architecture recommendation
  // ---------------------------------------------------------------------------
  console.log(bold("── Architecture: Permanent Image Storage ─────────────"));
  console.log(`
  ${bold("Option 1 — Commit images to Git")} (current approach, suitable for ≤ 50 images)
    • Copy static course images into public/images/courses/ and commit them.
    • New uploads from the admin panel are written to the same directory at runtime,
      but will be LOST on the next container restart because the filesystem is ephemeral.
    • Workflow: after an admin uploads a new image, SSH into the server, copy the file
      out, commit it to git, and redeploy. Impractical for frequent uploads.

  ${bold("Option 2 — Docker Volume Mount")} (recommended for the current stack)
    In docker-compose.yml or Coolify volume settings, add:

      volumes:
        - fartak_course_images:/app/public/images/courses

    This mounts a persistent named volume so uploaded files survive container restarts
    and redeployments. No code changes needed beyond what is already in this codebase.
    Backup the volume separately (e.g., \`docker run --volumes-from <container> tar czf ...\`).

  ${bold("Option 3 — Object Storage (S3 / Cloudflare R2)")} (best for scale)
    • Modify /api/upload to upload to S3/R2 instead of the local filesystem.
    • Store the returned CDN URL (e.g., https://cdn.example.com/courses/foo.jpg) in
      thumbnail_url. The CourseImage component already validates the prefix, so update
      VALID_PREFIX in components/CourseImage.tsx to accept the CDN origin.
    • Files survive redeployment, are globally distributed, and cost ~$0.015/GB/month.
    • Requires: AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, S3_BUCKET env vars and the
      @aws-sdk/client-s3 package (or equivalent for R2).
`);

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
