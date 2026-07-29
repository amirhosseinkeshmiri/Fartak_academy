import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

const coursePage = readFileSync(
  "app/(userDashboard)/dashboard/lms/[courseSlug]/page.tsx",
  "utf8",
);
const courseListPage = readFileSync(
  "app/(userDashboard)/dashboard/lms/page.tsx",
  "utf8",
);
const courseErrorBoundary = readFileSync(
  "app/(userDashboard)/dashboard/lms/[courseSlug]/error.tsx",
  "utf8",
);
const lmsRbac = readFileSync("utils/lmsRbac.ts", "utf8");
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
const scheduleUi = readFileSync(
  "features/lms/student/StudentCourseSchedule.tsx",
  "utf8",
);
const scheduleData = readFileSync(
  "data-layer/lms/schedule/lmsCourseSchedule.ts",
  "utf8",
);
const scheduleTypes = readFileSync("features/lms/schedule/types.ts", "utf8");

test("student course and chapter workspaces preserve existing LMS authorization", () => {
  for (const source of [coursePage, chapterPage]) {
    assert.match(source, /getSession\(\)/);
    assert.match(source, /assertStudent(?:Course|Chapter)Access\(course\.id/);
  }
  assert.match(coursePage, /redirect\("\/dashboard\/lms\?access=denied"\)/);
  assert.match(chapterPage, /redirect\("\/dashboard\/lms"\)/);
  assert.match(
    chapterPage,
    /workspace\.chapters\.findIndex\([\s\S]+item\.id === chapterId/,
  );
  assert.doesNotMatch(
    workspaceLoader,
    /requireAdmin|requireTeacher|requireMentor/,
  );
});

test("student course access distinguishes expected denial from infrastructure failure", () => {
  for (const code of ["UNAUTHENTICATED", "WRONG_ROLE", "NO_LMS_ENROLLMENT"]) {
    assert.match(lmsRbac, new RegExp(`"${code}"`));
  }
  assert.match(
    lmsRbac,
    /throw new StudentCourseAccessError\("NO_LMS_ENROLLMENT"\)/,
  );
  assert.match(coursePage, /error instanceof StudentCourseAccessError/);
  assert.match(
    coursePage,
    /if \(error\.code === "UNAUTHENTICATED"\) redirect\("\/login"\)/,
  );
  assert.match(coursePage, /throw error/);
  assert.doesNotMatch(
    coursePage,
    /catch\s*\{\s*redirect\("\/dashboard\/lms"\)/,
  );
  assert.match(coursePage, /courseResult\.status >= 500[\s\S]+throw new Error/);
});

test("course list shows safe denial feedback and a native full-card course link", () => {
  assert.match(courseListPage, /access === "denied"/);
  assert.match(courseListPage, /دسترسی آموزشی شما به این دوره فعال نیست/);
  assert.match(courseListPage, /href=\{`\/dashboard\/lms\/\$\{c\.slug\}`\}/);
  for (const cta of ["شروع دوره", "ادامه دوره", "مشاهده دوره"]) {
    assert.match(courseListPage, new RegExp(cta));
  }
  assert.doesNotMatch(courseListPage, /onClick=/);
  assert.doesNotMatch(
    courseListPage,
    /<Link[\s\S]*href=\{`\/dashboard\/lms\/\$\{c\.slug\}`\}[\s\S]*<Button/,
  );
  assert.match(courseListPage, /lms_course_route_unavailable/);
  assert.match(courseListPage, /invalid_slug/);
});

test("course workspace loads the enrollment-scoped schedule without replacing learning priority", () => {
  for (const state of ["شروع نشده", "در حال یادگیری", "تکمیل‌شده"]) {
    assert.match(coursePage, new RegExp(state));
  }
  for (const action of [
    "اصلاح تکلیف",
    "ارسال تکلیف",
    "ادامه یادگیری",
    "مرور دوره",
  ]) {
    assert.match(coursePage, new RegExp(action));
  }
  assert.match(
    coursePage,
    /getStudentCourseSchedule\(course\.id, session\.user_id\)/,
  );
  assert.match(
    coursePage,
    /getNextStudentCourseSession\(course\.id, session\.user_id\)/,
  );
  assert.match(coursePage, /deriveLmsCourseDeliveryStatus\(schedule\)/);
  assert.match(coursePage, /<StudentCourseSchedule/);
  assert.match(coursePage, /returnedChapter \?\?/);
  assert.match(coursePage, /unsubmittedChapter \?\?/);
  assert.match(coursePage, /incompleteChapter \?\?/);
  assert.doesNotMatch(coursePage, /starts_at|ends_at|meeting_url|next_session/);
});

test("student schedule access remains exact LMS enrollment access", () => {
  assert.match(scheduleData, /assertStudentCourseAccess\(courseId\)/);
  assert.match(scheduleData, /access\.session\.user_id !== userId/);
  assert.match(
    scheduleData,
    /item\.status IN \('scheduled', 'completed', 'cancelled', 'rescheduled'\)/,
  );
  assert.match(
    scheduleData,
    /item\.status IN \('scheduled', 'rescheduled'\)[\s\S]*item\.starts_at > NOW\(\)/,
  );
  assert.doesNotMatch(scheduleData, /FROM enrollments|JOIN enrollments/);
  assert.doesNotMatch(scheduleData, /catch[\s\S]*return \[\]/);
});

test("student schedule chapter links require same-course ancestry", () => {
  const studentReads = scheduleData.match(
    /export async function getStudentCourseSchedule([\s\S]*?)export async function createCourseScheduleItem/,
  )?.[1];
  assert.ok(studentReads);
  assert.match(
    studentReads,
    /chapter\.id = item\.chapter_id[\s\S]*chapter\.course_id = item\.course_id/,
  );
  assert.match(studentReads, /chapter\.id AS chapter_id/);
  assert.doesNotMatch(studentReads, /teacher\.phone/);
  assert.match(
    scheduleUi,
    /href=\{`\/dashboard\/lms\/\$\{courseSlug\}\/\$\{item\.chapterId\}`\}/,
  );
  assert.match(scheduleUi, /جلسه عمومی دوره/);
});

test("delivery and learning statuses are presented independently in Persian", () => {
  for (const label of [
    "برنامه اعلام نشده",
    "در انتظار شروع",
    "در حال برگزاری",
    "پایان‌یافته",
  ]) {
    assert.match(scheduleUi, new RegExp(label));
  }
  assert.match(scheduleUi, /وضعیت برگزاری:/);
  assert.match(coursePage, /وضعیت یادگیری شما:/);
});

test("next session and timetable expose approved student-safe details", () => {
  for (const copy of [
    "جلسه بعدی",
    "برنامه برگزاری دوره",
    "تاریخ و ساعت",
    "فصل مرتبط",
    "مدرس مشخص نشده",
    "نوع برگزاری",
    "لینک ورود نزدیک زمان جلسه در دسترس قرار می‌گیرد.",
  ]) {
    assert.match(scheduleUi, new RegExp(copy));
  }
  for (const status of [
    "برنامه‌ریزی‌شده",
    "برگزارشده",
    "لغوشده",
    "زمان تغییر کرده",
  ]) {
    assert.match(scheduleUi, new RegExp(status));
  }
  assert.match(
    scheduleUi,
    /formatScheduleDateTime\(item\.startsAt, item\.endsAt\)/,
  );
  assert.match(scheduleUi, /زمان قبلی:/);
  assert.match(scheduleUi, /item\.rescheduledFrom/);
  assert.match(scheduleUi, /hidden md:block/);
  assert.match(scheduleUi, /md:hidden/);
  assert.doesNotMatch(scheduleUi, /onClick|group-hover|hover:[^"]*block/);
});

test("schedule empty states distinguish unpublished, ended, and no future session", () => {
  for (const copy of [
    "برنامه برگزاری این دوره هنوز اعلام نشده است.",
    "جلسه آینده‌ای برای این دوره ثبت نشده است.",
    "جلسه‌های برنامه‌ریزی‌شده این دوره به پایان رسیده‌اند.",
  ]) {
    assert.match(scheduleUi, new RegExp(copy));
  }
  assert.match(scheduleUi, /items\.length === 0/);
  assert.match(scheduleUi, /deliveryStatus === "completed"/);
});

test("student schedule serializes no private teacher data or meeting link", () => {
  const studentModel = scheduleTypes.match(
    /export type StudentLmsScheduleItem = \{([\s\S]*?)\n\};/,
  )?.[1];
  assert.ok(studentModel);
  assert.doesNotMatch(studentModel, /meetingUrl|teacherId|email|phone/);
  assert.doesNotMatch(scheduleUi, /meetingUrl|teacherId|email|phone/);
  assert.doesNotMatch(
    scheduleUi,
    /ویرایش|حذف|لغو جلسه|sortOrder|createdAt|updatedAt/,
  );
});

test("course workspace has a narrow safe retry boundary", () => {
  assert.match(courseErrorBoundary, /"use client"/);
  assert.match(courseErrorBoundary, /reset/);
  assert.match(courseErrorBoundary, /تلاش مجدد/);
  assert.match(courseErrorBoundary, /href="\/dashboard\/lms"/);
  assert.doesNotMatch(courseErrorBoundary, /error\.message|error\.stack/);
});

test("workspace summary scopes progress, tasks, teachers, and mentors", () => {
  assert.match(workspaceLoader, /WHERE chapter\.course_id = \$1/);
  assert.match(workspaceLoader, /progress\.user_id = \$2/);
  assert.match(workspaceLoader, /submission\.student_id = \$2/);
  assert.match(workspaceLoader, /teacher_assignment\.chapter_id = chapter\.id/);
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
    "تکالیف باقی‌مانده",
    "مدرس فصل",
    "منتور دوره",
    "گفت‌وگو با منتور",
  ]) {
    assert.match(coursePage, new RegExp(copy));
  }
  assert.match(coursePage, /workspace\.chapters\.map/);
  assert.match(coursePage, /returned_task_count > 0/);
  assert.match(coursePage, /completed_lesson_count < chapter\.lesson_count/);
  assert.match(
    coursePage,
    /href=\{`\/dashboard\/lms\/\$\{courseSlug\}\/\$\{chapter\.id\}`\}/,
  );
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
  assert.match(
    chapterPage,
    /getStudentSubmission\(task\.id, session\.user_id\)/,
  );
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
  assert.doesNotMatch(
    changed,
    /migrations\/021_lms_task_files_and_submission_revisions\.sql/,
  );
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
