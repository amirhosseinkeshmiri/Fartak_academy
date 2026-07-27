import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");
const migration = read("migrations/008_lms_rbac.sql");
const ownership = read(
  "data-layer/lms/assignments/chapterTeacherOwnership.ts",
);
const rbac = read("utils/lmsRbac.ts");
const chapters = read("data-layer/lms/rbac/getTeacherChapters.ts");
const submissions = read(
  "data-layer/lms/teacher/getPendingSubmissions.ts",
);
const grading = read("data-layer/lms/tasks/gradeSubmission.ts");
const gradeRoute = read("app/api/lms/submissions/[submissionId]/route.ts");
const studentChapter = read(
  "app/(userDashboard)/dashboard/lms/[courseSlug]/[chapterId]/page.tsx",
);
const teacherPage = read(
  "app/(lmsPortal)/lms/teacher/chapters/[chapterId]/page.tsx",
);

test("one teacher per chapter remains enforced while teachers may own many chapters", () => {
  assert.match(migration, /UNIQUE \(chapter_id\)/);
  assert.doesNotMatch(migration, /UNIQUE \(teacher_id\)/);
});

test("bounded selector is server filtered to teacher-role users", () => {
  assert.match(ownership, /users\.role = 'teacher'/);
  assert.match(ownership, /LIMIT 25/);
  assert.doesNotMatch(ownership, /UPDATE users SET role/);
});

test("assignment mutations validate complete workspace ancestry", () => {
  assert.match(ownership, /JOIN lms_courses course ON course\.commerce_course_id = commerce\.id/);
  assert.match(ownership, /JOIN lms_chapters chapter ON chapter\.course_id = course\.id/);
  assert.match(ownership, /commerce\.id = \$1/);
  assert.match(ownership, /course\.id = \$2/);
  assert.match(ownership, /chapter\.id = \$3/);
  assert.match(ownership, /removed\.rowCount !== 1/);
});

test("chapter authorization is centralized and communication assignment grants nothing", () => {
  assert.match(rbac, /getTeacherAssignedChapter/);
  assert.match(rbac, /lms_teacher_chapter_assignments/);
  const instructionalSection = rbac.slice(0, rbac.indexOf("assertChatAccess"));
  assert.doesNotMatch(instructionalSection, /lms_course_teacher_assignments/);
});

test("teacher chapter list is assignment-scoped and aggregate, not N+1", () => {
  assert.match(chapters, /tca\.teacher_id = \$1/);
  assert.match(chapters, /COUNT\(DISTINCT lesson\.id\)/);
  assert.match(chapters, /COUNT\(DISTINCT task\.id\)/);
  assert.match(chapters, /COUNT\(DISTINCT enrollment\.user_id\)/);
});

test("central submissions are assigned, enrolled, bounded, and stable", () => {
  assert.match(submissions, /assignment\.teacher_id = \$1/);
  assert.match(submissions, /JOIN lms_enrollments enrollment/);
  assert.match(submissions, /Math\.min\(50/);
  assert.match(submissions, /LIMIT \$\$\{params\.length - 1\}/);
  assert.match(submissions, /submission\.submitted_at DESC,[\s\S]*submission\.id/);
});

test("teacher chapter workspace bulk-loads and avoids revision histories", () => {
  assert.match(teacherPage, /getSubmissionsForChapter/);
  assert.match(teacherPage, /getTaskFilesForChapter/);
  assert.doesNotMatch(teacherPage, /getSubmissionRevisions/);
  assert.doesNotMatch(teacherPage, /tasks\.map\(async/);
});

test("grading checks assignment, enrollment, score policy, and affected row", () => {
  assert.match(gradeRoute, /teacher_assigned/);
  assert.match(gradeRoute, /student_enrolled/);
  assert.match(gradeRoute, /validateSubmissionScore/);
  assert.match(grading, /lms_teacher_chapter_assignments/);
  assert.match(grading, /lms_enrollments/);
  assert.match(grading, /result\.rowCount === 1/);
});

test("student sees exact current chapter teacher and safe empty copy", () => {
  assert.match(studentChapter, /مدرس این فصل/);
  assert.match(studentChapter, /مدرس این فصل هنوز تعیین نشده است/);
  assert.doesNotMatch(studentChapter, /teacher_phone|teacher_email/);
});

test("assignment removal preserves historical grades and files", () => {
  assert.match(ownership, /DELETE FROM lms_teacher_chapter_assignments/);
  assert.doesNotMatch(ownership, /DELETE FROM lms_task_submissions/);
  assert.doesNotMatch(ownership, /UPDATE lms_task_submissions/);
  assert.doesNotMatch(ownership, /DELETE FROM lms_task_files/);
});

test("frozen systems and assignment storage architecture are unchanged", () => {
  const changed = new Set(
    execFileSync("git", ["diff", "--name-only", "HEAD"], {
      encoding: "utf8",
    }).trim().split("\n").filter(Boolean),
  );
  for (const frozen of [
    "utils/lmsPrivateStorage.ts",
    "data-layer/lms/tasks/submitTask.ts",
    "migrations/021_lms_task_files_and_submission_revisions.sql",
    "app/api/payment/route.ts",
    "app/api/receipt/route.ts",
    "utils/authGuard.ts",
    "app/(main)/toana/page.tsx",
  ]) {
    assert.equal(changed.has(frozen), false, frozen);
  }
});
