#!/usr/bin/env node

// Read-only verification of image references from a PostgreSQL custom archive.
// With --base-url it also checks direct, compatibility-route, and Next Image
// optimizer responses from an already-running local application.

const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const archive = path.resolve(
  process.argv.find((value) => value.startsWith("--archive="))?.slice(10) ||
    "backup2.backup",
);
const baseUrl = process.argv
  .find((value) => value.startsWith("--base-url="))
  ?.slice(11)
  .replace(/\/$/, "");
const extras = process.argv
  .filter((value) => value.startsWith("--extra="))
  .map((value) => value.slice(8));
const pgRestore = process.env.PG_RESTORE || "pg_restore";
const uploadRoot = path.resolve(
  process.env.FARTAK_PUBLIC_UPLOAD_DIR ||
    path.join(process.cwd(), "public", "uploads"),
);

function restoreTable(table) {
  const text = execFileSync(
    pgRestore,
    ["--data-only", `--table=${table}`, "--file=-", archive],
    { encoding: "utf8", windowsHide: true, maxBuffer: 64 * 1024 * 1024 },
  );
  const rows = [];
  let columns = [];
  let active = false;
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(
      new RegExp(`^COPY public\\.${table} \\((.+)\\) FROM stdin;$`),
    );
    if (match) {
      columns = match[1].split(",").map((column) => column.trim());
      active = true;
      continue;
    }
    if (active && line === "\\.") {
      active = false;
      continue;
    }
    if (!active) continue;
    const values = line.split("\t");
    rows.push(
      Object.fromEntries(columns.map((column, index) => [column, values[index]])),
    );
  }
  return rows;
}

function contentType(file) {
  const ext = path.extname(file).slice(1).toLowerCase();
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "svg") return "image/svg+xml";
  return null;
}

function signatureValid(file) {
  if (!fs.existsSync(file)) return false;
  const data = fs.readFileSync(file);
  if (data.length === 0) return false;
  const type = contentType(file);
  if (type === "image/jpeg") {
    return data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  }
  if (type === "image/png") {
    return data.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
  }
  if (type === "image/webp") {
    return (
      data.length >= 12 &&
      data.subarray(0, 4).toString("ascii") === "RIFF" &&
      data.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (type === "image/svg+xml") {
    const prefix = data.subarray(0, 512).toString("utf8").trimStart();
    return prefix.startsWith("<svg") || prefix.startsWith("<?xml");
  }
  return false;
}

function exactCase(file) {
  const parsed = path.parse(path.resolve(file));
  let current = parsed.root;
  for (const segment of path.resolve(file).slice(parsed.root.length).split(path.sep)) {
    if (!fs.existsSync(current)) return false;
    const exact = fs.readdirSync(current).find((entry) => entry === segment);
    if (!exact) return false;
    current = path.join(current, exact);
  }
  return true;
}

function candidates(url) {
  const decoded = decodeURIComponent(url);
  const result = [];
  if (decoded.startsWith("/images/")) {
    result.push(path.join(process.cwd(), "public", ...decoded.split("/").filter(Boolean)));
    result.push(
      path.join(uploadRoot, ...decoded.slice("/images/".length).split("/")),
    );
  } else if (decoded.startsWith("/uploads/")) {
    result.push(
      path.join(uploadRoot, ...decoded.slice("/uploads/".length).split("/")),
    );
  }
  return result;
}

function kind(url) {
  if (url.startsWith("/images/blog/") || url.startsWith("/uploads/blog/")) {
    return "blog";
  }
  if (
    url.startsWith("/images/lms/courses/") ||
    url.startsWith("/uploads/lms/courses/")
  ) {
    return "lms-course";
  }
  return "course";
}

async function request(url) {
  const started = Date.now();
  const response = await fetch(url, { redirect: "manual" });
  const body = Buffer.from(await response.arrayBuffer());
  return {
    status: response.status,
    contentType: response.headers.get("content-type"),
    imageResult: response.headers.get("x-image-result"),
    bytes: body.length,
    milliseconds: Date.now() - started,
  };
}

async function main() {
  if (!fs.existsSync(archive)) throw new Error(`Archive not found: ${archive}`);

  const courses = restoreTable("courses");
  const lmsCourses = restoreTable("lms_courses");
  const refs = [];
  for (const course of courses) {
    if (course.thumbnail_url && course.thumbnail_url !== "\\N") {
      refs.push(course.thumbnail_url);
    }
    if (course.sign_href && course.sign_href !== "\\N") {
      refs.push(
        course.sign_href.startsWith("/")
          ? course.sign_href
          : `/images/courses/signs/${course.sign_href}.jpg`,
      );
    }
  }
  for (const course of lmsCourses) {
    if (course.image && course.image !== "\\N") refs.push(course.image);
  }
  refs.push(...extras);

  const unique = [...new Set(refs)];
  const report = [];
  let runtimeFailures = 0;

  for (const url of unique) {
    const localCandidates = candidates(url);
    const existing = localCandidates.find((file) => fs.existsSync(file));
    const local = existing
      ? signatureValid(existing)
        ? exactCase(existing)
          ? "present-valid"
          : "case-mismatch"
        : "present-invalid"
      : "missing";

    const item = { url, local, file: existing ? path.relative(process.cwd(), existing) : null };
    if (baseUrl) {
      const proxyPath = `/api/public-image?kind=${encodeURIComponent(kind(url))}&src=${encodeURIComponent(url)}`;
      item.direct = await request(`${baseUrl}${url}`);
      item.compatibility = await request(`${baseUrl}${proxyPath}`);
      item.optimized = await request(
        `${baseUrl}/_next/image?url=${encodeURIComponent(proxyPath)}&w=640&q=75`,
      );
      for (const response of [item.compatibility, item.optimized]) {
        if (
          response.status !== 200 ||
          !response.contentType?.startsWith("image/") ||
          response.bytes === 0 ||
          response.milliseconds >= 3000
        ) {
          runtimeFailures += 1;
        }
      }
    }
    report.push(item);
  }

  console.log(JSON.stringify({ references: report, runtimeFailures }, null, 2));
  if (runtimeFailures > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
