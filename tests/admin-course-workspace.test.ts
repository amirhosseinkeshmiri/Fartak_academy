import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import {
  COURSE_WORKSPACE_SECTIONS,
  courseWorkspaceHref,
  isCourseWorkspaceSectionActive,
  resolveCourseAdminDestination,
} from "../features/admin/courses/workspace/courseWorkspaceConfig.ts";

test("workspace uses commerce identity and preserves standalone education", () => {
  assert.deepEqual(
    resolveCourseAdminDestination({
      commerceCourseId: "commerce-1",
      educationalCourseId: "education-1",
    }),
    { kind: "workspace", href: "/admin/courses/commerce-1" },
  );
  assert.deepEqual(
    resolveCourseAdminDestination({
      commerceCourseId: "commerce-1",
      educationalCourseId: null,
    }),
    { kind: "workspace", href: "/admin/courses/commerce-1" },
  );
  assert.deepEqual(
    resolveCourseAdminDestination({
      commerceCourseId: null,
      educationalCourseId: "education-1",
    }),
    {
      kind: "standalone-education",
      href: "/admin/lms/courses/education-1/edit",
    },
  );
  assert.deepEqual(resolveCourseAdminDestination({}), { kind: "missing" });
});

test("workspace section routes are stable and active by direct URL", () => {
  assert.deepEqual(
    COURSE_WORKSPACE_SECTIONS.map((section) => section.label),
    [
      "نمای کلی",
      "صفحه و فروش",
      "محتوای آموزشی",
      "برنامه برگزاری",
      "دانشجویان",
      "تیم آموزشی",
      "تکالیف و ارزیابی",
      "ارتباطات",
      "تنظیمات",
    ],
  );
  assert.equal(courseWorkspaceHref("course-1"), "/admin/courses/course-1");
  assert.equal(
    courseWorkspaceHref("course-1", "students"),
    "/admin/courses/course-1/students",
  );
  assert.equal(
    isCourseWorkspaceSectionActive(
      "/admin/courses/course-1/students",
      "course-1",
      "students",
    ),
    true,
  );
  assert.equal(
    isCourseWorkspaceSectionActive(
      "/admin/courses/course-1/edit",
      "course-1",
      "sales",
    ),
    true,
  );
});

test("all workspace section routes exist and existing routes remain intact", () => {
  for (const file of [
    "app/(admin)/admin/courses/[id]/page.tsx",
    "app/(admin)/admin/courses/[id]/sales/page.tsx",
    "app/(admin)/admin/courses/[id]/content/page.tsx",
    "app/(admin)/admin/courses/[id]/students/page.tsx",
    "app/(admin)/admin/courses/[id]/team/page.tsx",
    "app/(admin)/admin/courses/[id]/assignments/page.tsx",
    "app/(admin)/admin/courses/[id]/communication/page.tsx",
    "app/(admin)/admin/courses/[id]/settings/page.tsx",
    "app/(admin)/admin/courses/[id]/edit/page.tsx",
    "app/(admin)/admin/lms/courses/[id]/edit/page.tsx",
    "app/(admin)/admin/lms/courses/[id]/chapters/page.tsx",
    "app/(admin)/admin/lms/enrollments/page.tsx",
    "app/(admin)/admin/lms/assignments/mentor/page.tsx",
    "app/(admin)/admin/lms/assignments/teacher/page.tsx",
  ]) {
    assert.equal(existsSync(file), true, `${file} should remain reachable`);
  }
});

test("workspace composition is parameterized, bounded, and read-only", () => {
  const source = readFileSync(
    "data-layer/admin/getAdminCourseWorkspace.ts",
    "utf8",
  );
  assert.match(source, /WHERE c\.id = \$1/);
  assert.match(source, /\[commerceCourseId\]/);
  assert.match(source, /LIMIT 5/g);
  assert.doesNotMatch(source, /\.map\(\s*async/);
  assert.doesNotMatch(
    source,
    /\b(?:INSERT\s+INTO|UPDATE\s+(?:courses|lms_courses)|DELETE\s+FROM)\b/i,
  );
  assert.doesNotMatch(source, /SELECT\s+\*/i);
});

test("missing education is explained and never auto-created", () => {
  const ui = readFileSync(
    "features/admin/courses/workspace/CourseWorkspaceUI.tsx",
    "utf8",
  );
  assert.match(ui, /دوره آموزشی مرتبط وجود ندارد/);
  assert.match(ui, /ارتباط به‌صورت خودکار ساخته نمی‌شود/);
  assert.doesNotMatch(ui, /createEducationalCourse|adminCreateLmsCourse/);
});

test("course responsibilities remain distinct in administrator language", () => {
  const team = readFileSync(
    "app/(admin)/admin/courses/[id]/team/page.tsx",
    "utf8",
  );
  assert.match(team, /مدرس معرفی‌شده/);
  assert.match(team, /استاد فصل/);
  assert.match(team, /مسئول ارتباط آموزشی دوره/);
  assert.doesNotMatch(team, /mentor_teacher|lms_|program_key/);
});

test("workspace navigation is semantic and mobile-safe", () => {
  const navigation = readFileSync(
    "features/admin/courses/workspace/CourseWorkspaceNavigation.tsx",
    "utf8",
  );
  assert.match(navigation, /<nav aria-label="بخش‌های فضای مدیریت دوره"/);
  assert.match(navigation, /overflow-x-auto/);
  assert.match(navigation, /aria-current=\{active \? "page"/);
  assert.match(navigation, /focus-visible:ring-2/);
});

test("educational deletion remains secondary and outside workspace", () => {
  const deleteButton = readFileSync(
    "features/lms/admin/courses/DeleteLmsCourseButton.tsx",
    "utf8",
  );
  assert.match(deleteButton, /variant:\s*"outline"/);
  const settings = readFileSync(
    "app/(admin)/admin/courses/[id]/settings/page.tsx",
    "utf8",
  );
  assert.doesNotMatch(settings, /DeleteLmsCourseButton|adminDeleteLmsCourse/);
});
