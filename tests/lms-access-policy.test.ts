import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

const rbac = readFileSync("utils/lmsRbac.ts", "utf8");
const mentorProgress = readFileSync(
  "data-layer/lms/mentor/getStudentProgress.ts",
  "utf8",
);
const mentorSessions = readFileSync(
  "data-layer/lms/mentor/getMentorSessions.ts",
  "utf8",
);
const assignments = readFileSync(
  "data-layer/lms/student/getStudentAssignments.ts",
  "utf8",
);
const navigation = readFileSync(
  "lib/navigation/dashboardNavbarItems.ts",
  "utf8",
);

test("student LMS access derives from LMS enrollment, not commerce enrollment", () => {
  assert.match(
    rbac,
    /FROM lms_enrollments WHERE user_id = \$1 AND course_id = \$2/,
  );
  assert.doesNotMatch(rbac, /FROM enrollments/);
});

test("course, chapter, and task ancestry is centralized", () => {
  assert.match(rbac, /assertStudentChapterAccess/);
  assert.match(rbac, /assertCourseChapterAccess/);
  assert.match(rbac, /WHERE id = \$1 AND course_id = \$2/);
  assert.match(rbac, /JOIN lms_chapters ch ON ch\.id = t\.chapter_id/);
  const route = readFileSync(
    "app/api/lms/courses/[courseId]/chapters/[chapterId]/lessons/route.ts",
    "utf8",
  );
  assert.match(route, /assertCourseChapterAccess\(courseId, chapterId\)/);
});

test("teacher instructional access derives only from chapter assignment", () => {
  const teacherSection = rbac.slice(
    rbac.indexOf("assertTeacherForChapter"),
    rbac.indexOf("assertMentorForStudent"),
  );
  assert.match(
    teacherSection,
    /lms_teacher_chapter_assignments|isTeacherAssignedToChapter/,
  );
  assert.doesNotMatch(teacherSection, /lms_course_teacher_assignments/);
});

test("mentor data requires exact current student and course assignment", () => {
  assert.match(rbac, /assertMentorForStudentCourse/);
  for (const source of [mentorProgress, mentorSessions]) {
    assert.match(source, /assignment\.mentor_id/);
    assert.match(source, /assignment\.student_id/);
    assert.match(source, /assignment\.course_id/);
  }
});

test("former mentors cannot list or delete historical support sessions", () => {
  assert.match(
    mentorSessions,
    /EXISTS \([\s\S]*lms_mentor_student_assignments/,
  );
  assert.match(
    mentorSessions,
    /DELETE FROM lms_mentor_sessions[\s\S]*RETURNING session\.id/,
  );
});

test("student assignment overview is owner-scoped, bounded, and ancestry-derived", () => {
  assert.match(assignments, /WHERE enrollment\.user_id = \$1/);
  assert.match(
    assignments,
    /JOIN lms_chapters chapter ON chapter\.course_id = course\.id/,
  );
  assert.match(
    assignments,
    /JOIN lms_tasks task ON task\.chapter_id = chapter\.id/,
  );
  assert.match(assignments, /LIMIT \$2 OFFSET \$3/);
  assert.doesNotMatch(assignments, /revision\.content/);
});

test("student navigation has distinct destinations and one message entry", () => {
  for (const label of [
    "دوره‌ها",
    "دوره‌های خریداری‌شده",
    "توانای من",
    "تکالیف",
    "گفت‌وگوها",
  ]) {
    assert.match(navigation, new RegExp(label));
  }
  assert.equal(navigation.split('href: "/dashboard/messages"').length - 1, 1);
});

test("legacy chat routes redirect internally without mutation redirects", () => {
  const list = readFileSync(
    "app/(userDashboard)/dashboard/lms/chat/page.tsx",
    "utf8",
  );
  const detail = readFileSync(
    "app/(userDashboard)/dashboard/lms/chat/[sessionId]/page.tsx",
    "utf8",
  );
  assert.match(list, /redirect\(\"\/dashboard\/messages\"\)/);
  assert.match(detail, /redirect\(`\/dashboard\/messages\/\$\{sessionId\}`\)/);
});

test("mentor denial responses do not expose raw exceptions", () => {
  const notes = readFileSync("app/api/lms/mentor/notes/route.ts", "utf8");
  const sessions = readFileSync("app/api/lms/mentor/sessions/route.ts", "utf8");
  assert.doesNotMatch(notes, /e instanceof Error \? e\.message/);
  assert.doesNotMatch(sessions, /e instanceof Error \? e\.message/);
});

test("policy documentation covers sources, roles, denials, and limitations", () => {
  const policy = readFileSync("docs/lms-access-policy.md", "utf8");
  for (const heading of [
    "Sources of truth",
    "Role and resource matrix",
    "Route and denial conventions",
    "Known schema limitations",
  ]) {
    assert.match(policy, new RegExp(heading));
  }
});

test("server-client assignment rows use normalized selected primitives", () => {
  assert.match(assignments, /::text/);
  assert.equal(assignments.includes("SELECT *"), false);
  assert.doesNotMatch(assignments, /BigInt|callback|formatter/);
});

test("phase six does not modify frozen systems", () => {
  const changed = execFileSync("git", ["diff", "--name-only"], {
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .filter(Boolean)
    .filter(
      (path) =>
        path !== "features/toana/TavanaLandingPage.tsx" &&
        path !== "features/toana/TavanaInteractiveSections.tsx" &&
        path !== "features/toana/TavanaSectionNavigation.tsx" &&
        path !== "features/toana/tavanaSectionNavigationModel.ts" &&
        path !== "features/toana/TavanaCheckoutContinuation.tsx" &&
        path !== "app/(userDashboard)/dashboard/toana/checkout/page.tsx" &&
        path !== "app/api/payment/route.ts" &&
        path !== "app/api/receipt/route.ts" &&
        path !== "migrations/023_users_info_innovation_fund_answer.sql" &&
        path !== "migrations/024_cart_price_quote_snapshot.sql",
    )
    .join("\n");
  for (const path of [
    "app/api/payment",
    "app/api/receipt",
    "app/api/otp",
    "features/toana",
    "utils/lmsPrivateStorage.ts",
    "migrations/",
  ]) {
    assert.equal(changed.includes(path), false, `${path} must remain frozen`);
  }
});
