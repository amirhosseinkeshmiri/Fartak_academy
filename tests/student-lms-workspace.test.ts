import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

const coursePage = readFileSync(
  "app/(userDashboard)/dashboard/lms/[courseSlug]/page.tsx",
  "utf8",
);
const chapterPage = readFileSync(
  "app/(userDashboard)/dashboard/lms/[courseSlug]/[chapterId]/page.tsx",
  "utf8",
);
const workspaceLoader = readFileSync(
  "data-layer/lms/student/getStudentCourseWorkspace.ts",
  "utf8",
);
const workspaceUi = readFileSync(
  "features/lms/student/LearnerWorkspaceUI.tsx",
  "utf8",
);

test("student course and chapter workspaces preserve existing LMS authorization", () => {
  for (const source of [coursePage, chapterPage]) {
    assert.match(source, /getSession\(\)/);
    assert.match(source, /assertStudent(?:Course|Chapter)Access\(course\.id/);
    assert.match(source, /redirect\("\/dashboard\/lms"\)/);
  }
  assert.match(
    chapterPage,
    /workspace\.chapters\.findIndex\([\s\S]+item\.id === chapterId/,
  );
  assert.doesNotMatch(workspaceLoader, /requireAdmin|requireTeacher|requireMentor/);
});

test("workspace summary scopes progress, tasks, teachers, and mentors", () => {
  assert.match(workspaceLoader, /WHERE chapter\.course_id = \$1/);
  assert.match(workspaceLoader, /progress\.user_id = \$2/);
  assert.match(workspaceLoader, /submission\.student_id = \$2/);
  assert.match(
    workspaceLoader,
    /teacher_assignment\.chapter_id = chapter\.id/,
  );
  assert.match(workspaceLoader, /assignment\.student_id = \$1/);
  assert.match(workspaceLoader, /assignment\.course_id = \$2/);
  assert.match(workspaceLoader, /chat\.conversation_type = 'mentor_student'/);
  assert.doesNotMatch(workspaceLoader, /INSERT|UPDATE|DELETE/);
});

test("course workspace presents progress, ordered chapters, team, and next action", () => {
  for (const copy of [
    "پیشرفت کل دوره",
    "گام بعدی پیشنهادی",
    "مسیر فصل‌ها",
    "درس‌های تکمیل‌شده",
    "تکالیف ارسال‌شده",
    "مدرس فصل",
    "منتور دوره",
    "گفت‌وگو با منتور",
  ]) {
    assert.match(coursePage, new RegExp(copy));
  }
  assert.match(coursePage, /workspace\.chapters\.map/);
  assert.match(coursePage, /returned_task_count > 0/);
  assert.match(coursePage, /completed_lesson_count < chapter\.lesson_count/);
  assert.match(coursePage, /href=\{`\/dashboard\/lms\/\$\{courseSlug\}\/\$\{chapter\.id\}`\}/);
});

test("chapter workspace keeps lessons, files, tasks, submissions, and team together", () => {
  for (const copy of [
    "اقدام بعدی",
    "درس‌های این فصل",
    "فایل‌های آموزشی",
    "تکالیف فصل",
    "صورت تکلیف، مهلت، وضعیت ارسال و بازخورد",
    "مدرس این فصل",
    "منتور دوره",
    "فصل قبل",
    "فصل بعد",
  ]) {
    assert.match(chapterPage, new RegExp(copy));
  }
  assert.match(chapterPage, /<LessonCompleteButton/);
  assert.match(chapterPage, /<TaskSubmitForm/);
  assert.match(chapterPage, /\/api\/lms\/files\//);
  assert.match(chapterPage, /getStudentSubmission\(task\.id, session\.user_id\)/);
  assert.match(chapterPage, /SUBMISSION_LABELS\[submission\.status\]/);
});

test("learner workspace remains responsive and keyboard navigable", () => {
  assert.match(coursePage, /grid-cols-2[\s\S]+lg:grid-cols-4/);
  assert.match(coursePage, /xl:grid-cols-\[minmax\(0,1fr\)_19rem\]/);
  assert.match(chapterPage, /sm:flex-row/);
  assert.match(chapterPage, /focus-visible:ring-2/);
  assert.match(workspaceUi, /aria-label=\{title\}/);
  assert.doesNotMatch(coursePage, /<div[^>]+onClick=/);
  assert.doesNotMatch(chapterPage, /<div[^>]+onClick=/);
});

test("phase four preserves assignment storage and the workspace loader boundary", () => {
  const changed = execFileSync("git", ["diff", "--name-only", "HEAD"], {
    encoding: "utf8",
  });
  assert.doesNotMatch(changed, /migrations\/021_lms_task_files_and_submission_revisions\.sql/);
  assert.doesNotMatch(changed, /utils\/lmsPrivateStorage\.ts/);
  assert.doesNotMatch(workspaceLoader, /lms_task_files|submission_revisions/);
  assert.match(chapterPage, /getSubmissionRevisions|getTaskFiles/);
});

test("phase two leaves frozen commerce and payment files unchanged", () => {
  const changed = new Set(
    execFileSync("git", ["diff", "--name-only", "HEAD"], {
      encoding: "utf8",
    })
      .trim()
      .split("\n")
      .filter(Boolean),
  );
  for (const frozen of [
    "app/api/cart/route.ts",
    "app/api/payment/route.ts",
    "app/api/receipt/route.ts",
    "data-layer/payment/SendPayment.ts",
    "lib/cartPricing.ts",
    "lib/paymentReceipt.ts",
  ]) {
    assert.equal(changed.has(frozen), false, `${frozen} must remain unchanged`);
  }
});
