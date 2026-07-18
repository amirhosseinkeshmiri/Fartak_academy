#!/usr/bin/env node

// Read-only PostgreSQL custom-backup audit.
// It streams archive contents through pg_restore and never connects to a DB.

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const archive = path.resolve(process.argv[2] || "backup2.backup");
const pgRestore = process.env.PG_RESTORE || "pg_restore";

if (!fs.existsSync(archive)) {
  console.error(`Backup not found: ${archive}`);
  process.exit(1);
}

function restoreText(args) {
  return execFileSync(pgRestore, args, {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
  });
}

function parseCopy(table) {
  const text = restoreText([
    "--data-only",
    `--table=${table}`,
    "--file=-",
    archive,
  ]);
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

function uuidArray(value) {
  if (!value || value === "\\N" || value === "{}") return [];
  return value
    .slice(1, -1)
    .split(",")
    .filter(Boolean)
    .map((item) => item.replace(/^"|"$/g, ""));
}

function sha256(file) {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(file));
  return hash.digest("hex");
}

try {
  const header = fs.readFileSync(archive).subarray(0, 5).toString("ascii");
  if (header !== "PGDMP") {
    throw new Error("Archive is not a PostgreSQL custom-format backup (PGDMP).");
  }

  const toc = restoreText(["--list", archive]);
  const tableNames = [
    ...new Set(
      [...toc.matchAll(/;\s+\d+\s+\d+\s+TABLE DATA public ([^\s]+)\s/g)].map(
        (match) => match[1],
      ),
    ),
  ].sort();

  const tableRows = Object.fromEntries(
    tableNames.map((table) => [table, parseCopy(table)]),
  );
  const counts = Object.fromEntries(
    tableNames.map((table) => [table, tableRows[table].length]),
  );

  const courses = tableRows.courses;
  const courseIds = new Set(courses.map((course) => course.id));
  const carts = tableRows.cart;
  let currentCartOrphans = 0;
  let lockedCartOrphans = 0;
  let affectedPendingCarts = 0;

  for (const cart of carts) {
    const current = uuidArray(cart.courses_id).filter((id) => !courseIds.has(id));
    const locked = uuidArray(cart.locked_courses_id).filter(
      (id) => !courseIds.has(id),
    );
    currentCartOrphans += current.length;
    lockedCartOrphans += locked.length;
    if (cart.status === "pending" && (current.length || locked.length)) {
      affectedPendingCarts += 1;
    }
  }

  const imageRoot = path.join(process.cwd(), "public");
  const courseImages = courses.map((course) => course.thumbnail_url);
  const invalidCourseImagePaths = courseImages.filter(
    (value) => value !== "\\N" && !value.startsWith("/images/courses/"),
  );
  const missingCourseImages = courseImages.filter((value) => {
    if (value === "\\N" || !value.startsWith("/images/courses/")) return false;
    return !fs.existsSync(path.join(imageRoot, ...value.split("/").filter(Boolean)));
  });

  const signReferences = courses
    .map((course) => course.sign_href)
    .filter((value) => value && value !== "\\N");
  const normalizedSigns = signReferences.map((value) =>
    value.startsWith("/")
      ? value
      : `/images/courses/signs/${value}.jpg`,
  );
  const missingSignImages = [
    ...new Set(
      normalizedSigns.filter(
        (value) =>
          !fs.existsSync(path.join(imageRoot, ...value.split("/").filter(Boolean))),
      ),
    ),
  ];
  const sharedSignValues = [
    ...new Set(
      signReferences.filter(
        (value, index, all) => all.indexOf(value) !== index,
      ),
    ),
  ];

  const lmsImages = tableRows.lms_courses.map((course) => course.image);
  const missingLmsImages = lmsImages.filter((value) => {
    if (value === "\\N" || !value.startsWith("/images/lms/courses/")) return false;
    return !fs.existsSync(path.join(imageRoot, ...value.split("/").filter(Boolean)));
  });

  const relationships = [
    ["users_info", "user_id", "users", "id"],
    ["cart", "user_id", "users_info", "user_id"],
    ["enrollments", "user_id", "users_info", "user_id"],
    ["enrollments", "course_id", "courses", "id"],
    ["certificates", "user_id", "users_info", "id"],
    ["certificates", "course_id", "courses", "id"],
    ["processed_refnums", "cart_uuid", "cart", "uuid"],
    ["blog_reviews", "post_id", "blog_posts", "id"],
    ["blog_reviews", "user_id", "users", "id"],
    ["courses", "hero_image_id", "media", "id"],
    ["blog_posts", "image_id", "media", "id"],
    ["lms_courses", "image_id", "media", "id"],
    ["lms_courses", "commerce_course_id", "courses", "id"],
    ["lms_chapters", "course_id", "lms_courses", "id"],
    ["lms_lessons", "chapter_id", "lms_chapters", "id"],
    ["lms_enrollments", "user_id", "users", "id"],
    ["lms_enrollments", "course_id", "lms_courses", "id"],
    ["lms_chapter_files", "chapter_id", "lms_chapters", "id"],
    ["lms_chapter_files", "uploaded_by", "users", "id"],
    ["lms_progress", "user_id", "users", "id"],
    ["lms_progress", "lesson_id", "lms_lessons", "id"],
    ["lms_teacher_chapter_assignments", "teacher_id", "users", "id"],
    ["lms_teacher_chapter_assignments", "assigned_by", "users", "id"],
    ["lms_teacher_chapter_assignments", "chapter_id", "lms_chapters", "id"],
    ["lms_mentor_student_assignments", "mentor_id", "users", "id"],
    ["lms_mentor_student_assignments", "student_id", "users", "id"],
    ["lms_mentor_student_assignments", "assigned_by", "users", "id"],
    ["lms_mentor_student_assignments", "course_id", "lms_courses", "id"],
    ["lms_chat_sessions", "mentor_id", "users", "id"],
    ["lms_chat_sessions", "student_id", "users", "id"],
    ["lms_chat_sessions", "course_id", "lms_courses", "id"],
    ["lms_chat_messages", "session_id", "lms_chat_sessions", "id"],
    ["lms_chat_messages", "sender_id", "users", "id"],
    ["lms_tasks", "chapter_id", "lms_chapters", "id"],
    ["lms_task_submissions", "task_id", "lms_tasks", "id"],
    ["lms_task_submissions", "student_id", "users", "id"],
    ["lms_task_submissions", "graded_by", "users", "id"],
    ["lms_mentor_notes", "mentor_id", "users", "id"],
    ["lms_mentor_notes", "student_id", "users", "id"],
    ["lms_mentor_sessions", "mentor_id", "users", "id"],
    ["lms_mentor_sessions", "student_id", "users", "id"],
    ["lms_mentor_sessions", "course_id", "lms_courses", "id"],
  ];
  const relationshipOrphans = {};
  for (const [childTable, childColumn, parentTable, parentColumn] of relationships) {
    const parentValues = new Set(
      tableRows[parentTable].map((row) => row[parentColumn]),
    );
    const count = tableRows[childTable].filter((row) => {
      const value = row[childColumn];
      return value && value !== "\\N" && !parentValues.has(value);
    }).length;
    if (count) {
      relationshipOrphans[
        `${childTable}.${childColumn}->${parentTable}.${parentColumn}`
      ] = count;
    }
  }

  const duplicateSpecs = [
    ["users", ["phone"]],
    ["users_info", ["user_id"]],
    ["users_info", ["phone"]],
    ["users_info", ["national_code"]],
    ["courses", ["href"]],
    ["enrollments", ["user_id", "course_id"]],
    ["lms_courses", ["slug"]],
    ["lms_courses", ["commerce_course_id"]],
    ["lms_enrollments", ["user_id", "course_id"]],
  ];
  const duplicateValues = {};
  for (const [table, columns] of duplicateSpecs) {
    const seen = new Set();
    let duplicates = 0;
    for (const row of tableRows[table]) {
      const values = columns.map((column) => row[column]);
      if (values.some((value) => !value || value === "\\N")) continue;
      const key = JSON.stringify(values);
      if (seen.has(key)) duplicates += 1;
      else seen.add(key);
    }
    if (duplicates) duplicateValues[`${table}(${columns.join(",")})`] = duplicates;
  }

  const result = {
    archive: {
      file: path.basename(archive),
      bytes: fs.statSync(archive).size,
      sha256: sha256(archive),
      format: "PostgreSQL custom",
    },
    objects: {
      tables_with_data_entries: tableNames.length,
      tables: counts,
      has_media_table: /\sTABLE public media\s/.test(toc),
      has_views: /\sVIEW public\s/.test(toc),
      has_triggers: /\sTRIGGER public\s/.test(toc),
    },
    integrity: {
      current_cart_course_orphans: currentCartOrphans,
      locked_cart_course_orphans: lockedCartOrphans,
      affected_pending_carts: affectedPendingCarts,
      normal_relationship_orphans: relationshipOrphans,
      duplicate_unique_values: duplicateValues,
    },
    images: {
      invalid_course_path_count: invalidCourseImagePaths.length,
      missing_course_files: missingCourseImages,
      missing_sign_files: missingSignImages,
      shared_sign_value_count: sharedSignValues.length,
      missing_lms_files: missingLmsImages,
    },
  };

  console.log(JSON.stringify(result, null, 2));
  process.exit(
    currentCartOrphans ||
        lockedCartOrphans ||
        missingCourseImages.length ||
        missingSignImages.length ||
        missingLmsImages.length
      ? 2
      : 0,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  console.error(
    "Set PG_RESTORE to the full pg_restore executable path when it is not on PATH.",
  );
  process.exit(1);
}
