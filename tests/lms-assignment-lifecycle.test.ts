import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");
const migration = read(
  "migrations/021_lms_task_files_and_submission_revisions.sql",
);
const submit = read("data-layer/lms/tasks/submitTask.ts");
const taskFiles = read("app/api/lms/tasks/[taskId]/files/route.ts");
const taskDownload = read("app/api/lms/task-files/[fileId]/route.ts");
const revisionDownload = read(
  "app/api/lms/submission-revisions/[revisionId]/file/route.ts",
);
const grading = read("app/api/lms/submissions/[submissionId]/route.ts");
const storage = read("utils/lmsPrivateStorage.ts");
const mentor = read("data-layer/lms/mentor/getStudentProgress.ts");

test("task files and immutable revisions use distinct additive tables", () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS lms_task_files/);
  assert.ok(migration.includes("REFERENCES lms_tasks(id) ON DELETE CASCADE"));
  assert.match(
    migration,
    /CREATE TABLE IF NOT EXISTS lms_task_submission_revisions/,
  );
  assert.ok(migration.includes("UNIQUE (submission_id, revision_number)"));
  assert.doesNotMatch(migration, /ALTER TABLE\s+lms_chapter_files/i);
});

test("migration backfills revision one without copying bytes", () => {
  assert.match(
    migration,
    /revision_number,[\s\S]*SELECT[\s\S]*submission\.id,[\s\S]*1,/,
  );
  assert.match(
    migration,
    /NOT EXISTS \([\s\S]*revision\.submission_id = submission\.id/,
  );
  assert.ok(migration.includes("'submissions/'"));
  assert.doesNotMatch(migration, /pg_read_file|COPY\s/i);
});

test("submission writes are serialized and current state follows the latest revision", () => {
  assert.ok(submit.includes("ON CONFLICT (task_id, student_id) DO NOTHING"));
  assert.match(submit, /FOR UPDATE/);
  assert.ok(submit.includes("MAX(revision_number)"));
  assert.match(submit, /INSERT INTO lms_task_submission_revisions/);
  assert.match(
    submit,
    /score = NULL,[\s\S]*feedback = NULL,[\s\S]*graded_by = NULL/,
  );
  assert.match(submit, /finalizeStagedPrivateLmsFile/);
  assert.match(submit, /ROLLBACK/);
  assert.match(submit, /cleanupPrivateLmsFile/);
});

test("task file mutation requires task authorization and controlled compensation", () => {
  assert.ok(taskFiles.includes("assertTaskAccess(taskId)"));
  assert.ok(
    taskFiles.includes(
      'session.role !== "admin" && session.role !== "teacher"',
    ),
  );
  assert.match(taskFiles, /quarantinePrivateLmsFile/);
  assert.match(taskFiles, /restoreQuarantinedPrivateLmsFile/);
  assert.ok(taskFiles.includes("deleted.rowCount !== 1"));
  assert.doesNotMatch(taskFiles, /error\.message/);
});

test("downloads authorize by opaque database id before resolving storage", () => {
  for (const route of [taskDownload, revisionDownload]) {
    assert.match(route, /WHERE[\s\S]*\.id = \$1/);
    assert.match(route, /resolvePrivateLmsStorageKey/);
    assert.match(route, /privateFileResponse/);
  }
  assert.match(taskDownload, /lms_teacher_chapter_assignments/);
  assert.match(taskDownload, /lms_enrollments/);
  assert.ok(revisionDownload.includes("student_id = $2 AND course_id = $3"));
  assert.ok(
    revisionDownload.includes("revision.student_id, revision.course_id"),
  );
});

test("assignment file validation is explicit and responses are private", () => {
  for (const extension of [
    ".pdf",
    ".doc",
    ".docx",
    ".xls",
    ".xlsx",
    ".zip",
    ".png",
    ".jpg",
    ".jpeg",
  ]) {
    assert.ok(storage.includes(`"${extension}"`));
  }
  assert.ok(
    storage.includes("LMS_ASSIGNMENT_MAX_FILE_SIZE = 50 * 1024 * 1024"),
  );
  assert.match(storage, /DANGEROUS_EXTENSION_PARTS/);
  assert.match(storage, /MIME_MISMATCH/);
  assert.match(storage, /"Cache-Control": "private, no-store"/);
  assert.match(storage, /"X-Content-Type-Options": "nosniff"/);
});

test("grading enforces max score and exactly one authorized update", () => {
  assert.ok(grading.includes("task.max_score"));
  assert.match(grading, /validateSubmissionScore/);
  assert.ok(grading.includes("if (!updated)"));
  assert.doesNotMatch(grading, /adminGetTaskById/);
});

test("mentor task visibility is scoped by mentor, student, and course", () => {
  assert.ok(mentor.includes("assignment.mentor_id = $1"));
  assert.ok(mentor.includes("assignment.student_id = $2"));
  assert.ok(mentor.includes("course.id = assignment.course_id"));
  assert.ok(mentor.includes("submission.feedback"));
});

test("frozen payment, auth, OTP, and commerce sources are unchanged", () => {
  const changed = execFileSync("git", ["diff", "--name-only", "HEAD"], {
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .filter(Boolean);
  const frozen = [
    /^app\/api\/(otp|auth)\//,
    /^data-layer\/(payment|otp|auth)\//,
    /^lib\/paymentReceipt/,
  ];
  for (const file of changed) {
    assert.equal(
      frozen.some((pattern) => pattern.test(file)),
      false,
      file,
    );
  }
});
