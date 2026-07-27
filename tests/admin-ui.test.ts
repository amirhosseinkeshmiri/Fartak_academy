import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import {
  adminNavigation,
  isAdminGroupActive,
  isAdminRouteActive,
} from "../features/admin/navigation/adminNavigationConfig.ts";
import {
  adminRoleLabel,
  canUseLegacyAdminToggle,
} from "../lib/adminUserRoles.ts";

test("admin navigation uses the required Persian primary groups", () => {
  assert.deepEqual(
    adminNavigation.map((item) => item.label),
    [
      "داشبورد",
      "دوره‌ها",
      "کاربران",
      "ثبت‌نام‌ها",
      "ارتباطات",
      "فروش",
      "وبلاگ",
    ],
  );
  assert.equal(
    adminNavigation.some((item) => item.label === "تکالیف"),
    false,
  );
  assert.equal(
    adminNavigation.some((item) => item.label === "تنظیمات"),
    false,
  );
  assert.equal(
    adminNavigation.every(
      (item) => Boolean(item.href) || Boolean(item.children?.length),
    ),
    true,
  );
  const links = adminNavigation.flatMap((item) => [
    ...(item.href ? [item.href] : []),
    ...(item.children?.map((child) => child.href) ?? []),
  ]);
  assert.equal(links.includes("/admin/lms/assignments/teacher"), false);
});

test("admin navigation resolves active sections and child routes", () => {
  assert.equal(isAdminRouteActive("/admin", "/admin"), true);
  assert.equal(isAdminRouteActive("/admin/users/123", "/admin/users"), true);
  assert.equal(isAdminRouteActive("/admin/courses", "/admin", false), false);

  const courseGroup = adminNavigation.find((item) => item.label === "دوره‌ها");
  assert.ok(courseGroup);
  assert.equal(
    isAdminGroupActive("/admin/lms/courses/123/chapters", courseGroup),
    true,
  );
  assert.equal(
    adminNavigation.filter((group) =>
      isAdminGroupActive("/admin/lms/courses/123/chapters", group),
    ).length,
    1,
  );
});

test("mobile admin navigation uses the accessible existing sheet pattern", () => {
  const shell = readFileSync("features/admin/shell/AdminShell.tsx", "utf8");
  assert.match(shell, /aria-label="باز کردن منوی مدیریت"/);
  assert.match(shell, /<SheetTitle/);
  assert.match(shell, /<SheetDescription/);
  assert.match(shell, /<SheetClose asChild>/);
  assert.match(shell, /closeLabel="بستن منوی مدیریت"/);
  assert.match(shell, /onNavigate=\{\(\) => setMobileOpen\(false\)\}/);
  assert.match(shell, /useEffect\(\(\) => \{\s*setMobileOpen\(false\)/);
});

test("shared Sheet close label remains compatible and configurable", () => {
  const sheet = readFileSync("components/ui/sheet.tsx", "utf8");
  assert.match(sheet, /closeLabel = "Close"/);
  assert.match(sheet, /closeLabel\?: string/);
  assert.match(sheet, /<span className="sr-only">\{closeLabel\}<\/span>/);
  assert.doesNotMatch(sheet, /بستن منوی مدیریت/);
});

test("mentor assignment page does not expose database implementation details", () => {
  const page = readFileSync(
    "app/(admin)/admin/lms/assignments/mentor/page.tsx",
    "utf8",
  );
  assert.doesNotMatch(page, /در جدول lms_mentor_student_assignments ذخیره/);
  assert.match(page, /برای دانشجویان هر دوره منتور تعیین کنید/);
});

test("actual user roles are labeled and operational roles are protected", () => {
  assert.equal(adminRoleLabel("admin"), "مدیر");
  assert.equal(adminRoleLabel("teacher"), "استاد");
  assert.equal(adminRoleLabel("mentor"), "منتور");
  assert.equal(adminRoleLabel("user"), "کاربر");
  assert.equal(canUseLegacyAdminToggle("user"), true);
  assert.equal(canUseLegacyAdminToggle("admin"), true);
  assert.equal(canUseLegacyAdminToggle("teacher"), false);
  assert.equal(canUseLegacyAdminToggle("mentor"), false);

  const page = readFileSync("app/(admin)/admin/users/page.tsx", "utf8");
  assert.match(page, /canUseLegacyAdminToggle\(user\.role\)/);
  assert.match(page, /تغییر نقش پس از تکمیل مدیریت نقش‌ها/);
  assert.match(page, /AdminStatusBadge status=\{`role-\$\{user\.role\}`\}/);
});

test("current admin destinations remain present in navigation", () => {
  const links = new Set(
    adminNavigation.flatMap((item) => [
      ...(item.href ? [item.href] : []),
      ...(item.children?.map((child) => child.href) ?? []),
    ]),
  );
  for (const route of [
    "/admin",
    "/admin/users",
    "/admin/courses",
    "/admin/lms/courses",
    "/admin/enrollments",
    "/admin/lms/enrollments",
    "/admin/lms/assignments/mentor",
    "/admin/orders",
    "/admin/discounts",
    "/admin/blog",
    "/admin/blog/new",
    "/admin/blog/reviews",
  ]) {
    assert.equal(links.has(route), true, `${route} should remain reachable`);
  }
});

test("all reviewed admin routes remain implemented", () => {
  for (const file of [
    "app/(admin)/admin/page.tsx",
    "app/(admin)/admin/users/page.tsx",
    "app/(admin)/admin/courses/page.tsx",
    "app/(admin)/admin/lms/courses/page.tsx",
    "app/(admin)/admin/lms/enrollments/page.tsx",
    "app/(admin)/admin/lms/assignments/mentor/page.tsx",
    "app/(admin)/admin/lms/assignments/teacher/page.tsx",
    "app/(admin)/admin/enrollments/page.tsx",
    "app/(admin)/admin/orders/page.tsx",
    "app/(admin)/admin/discounts/page.tsx",
    "app/(admin)/admin/blog/page.tsx",
    "app/(admin)/admin/blog/new/page.tsx",
    "app/(admin)/admin/blog/reviews/page.tsx",
  ]) {
    assert.equal(existsSync(file), true, `${file} should remain implemented`);
  }
});

test("targeted admin pages avoid technical terminology in visible copy", () => {
  for (const file of [
    "app/(admin)/admin/lms/courses/page.tsx",
    "app/(admin)/admin/lms/enrollments/page.tsx",
    "app/(admin)/admin/lms/assignments/mentor/page.tsx",
    "features/lms/admin/assignments/MentorAssignmentForm.tsx",
    "features/lms/admin/courses/LmsCourseEditForm.tsx",
    "features/lms/admin/courses/LmsCourseNewForm.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /دوره(?:‌| )های LMS|ثبت(?:‌| )نام LMS|آدرس \(slug\)/);
    assert.doesNotMatch(
      source,
      /در جدول lms_|کلید program_key|نوع گفت‌وگوی mentor_(?:student|teacher)/,
    );
  }
});

test("icon-only destructive file action has an accessible label", () => {
  const manager = readFileSync(
    "features/lms/admin/chapters/ChapterFileManager.tsx",
    "utf8",
  );
  assert.match(manager, /aria-label=\{`حذف فایل \$\{f\.name\}`\}/);

  const courseDelete = readFileSync(
    "features/lms/admin/courses/DeleteLmsCourseButton.tsx",
    "utf8",
  );
  assert.match(courseDelete, /این عملیات برگشت‌پذیر نیست/);
  assert.match(courseDelete, /variant:\s*"outline"/);
});
