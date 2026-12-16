import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

const adminNavigation = readFileSync(
  "features/admin/navigation/adminNavigationConfig.ts",
  "utf8",
);
const studentNavigation = readFileSync(
  "lib/navigation/dashboardNavbarItems.ts",
  "utf8",
);
const publicNavigation = readFileSync("components/header/Navbar.tsx", "utf8");
const adminCourses = readFileSync("app/(admin)/admin/courses/page.tsx", "utf8");
const adminTavana = readFileSync(
  "app/(admin)/admin/lms/courses/page.tsx",
  "utf8",
);
const studentTavana = readFileSync(
  "app/(userDashboard)/dashboard/lms/page.tsx",
  "utf8",
);
const workspaceUi = readFileSync(
  "features/admin/courses/workspace/CourseWorkspaceUI.tsx",
  "utf8",
);
const workspaceConfig = readFileSync(
  "features/admin/courses/workspace/courseWorkspaceConfig.ts",
  "utf8",
);

test("administrator navigation exposes only the approved course category names", () => {
  assert.match(adminNavigation, /label: "دوره‌ها", href: "\/admin\/courses"/);
  assert.match(
    adminNavigation,
    /label: "توانا", href: "\/admin\/lms\/courses"/,
  );
  assert.doesNotMatch(
    adminNavigation,
    /دوره‌های فروش|دوره‌های آموزشی|دوره‌های LMS/,
  );
});

test("student and public navigation use the approved naming", () => {
  assert.match(
    studentNavigation,
    /name: "توانای من", href: "\/dashboard\/lms"/,
  );
  assert.match(publicNavigation, /name: "دوره‌ها", href: "\/courses"/);
  assert.match(publicNavigation, /name: "توانا", href: "\/toana"/);
  assert.doesNotMatch(
    studentNavigation,
    /دوره‌های آموزشی|آموزش‌های من|دوره‌های LMS/,
  );
});

test("course lists and workspace distinguish دوره‌ها from توانا", () => {
  assert.match(adminCourses, /title="دوره‌ها"/);
  assert.match(adminTavana, /title="توانا"/);
  assert.match(studentTavana, />\s*توانای من\s*</);
  assert.match(workspaceUi, /توانای مرتبط وجود ندارد/);
  assert.doesNotMatch(
    `${adminCourses}\n${adminTavana}\n${studentTavana}\n${workspaceUi}`,
    /دوره‌های فروش|دوره‌های آموزشی|دوره‌های LMS/,
  );
});

test("operational educational wording remains intact", () => {
  assert.match(workspaceConfig, /label: "محتوای آموزشی"/);
  assert.match(adminNavigation, /label: "دسترسی آموزشی"/);
});

test("course routes and internal identifiers remain unchanged", () => {
  assert.match(adminNavigation, /href: "\/admin\/courses"/);
  assert.match(adminNavigation, /href: "\/admin\/lms\/courses"/);
  assert.match(studentNavigation, /href: "\/dashboard\/lms"/);

  const scheduleTypes = readFileSync("features/lms/schedule/types.ts", "utf8");
  const scheduleMigration = readFileSync(
    "migrations/022_lms_course_schedule.sql",
    "utf8",
  );
  assert.match(scheduleTypes, /StudentLmsScheduleItem/);
  assert.match(scheduleMigration, /lms_course_schedule_items/);
  assert.match(scheduleMigration, /REFERENCES lms_courses/);
});

test("naming changes add no migration or frozen-system implementation changes", () => {
  const allowedLaterFeatureFiles = new Set([
    "app/api/payment/route.ts",
    "app/api/receipt/route.ts",
    "migrations/023_users_info_innovation_fund_answer.sql",
    "migrations/024_cart_price_quote_snapshot.sql",
  ]);
  const changed = execFileSync("git", ["diff", "--name-only", "HEAD"], {
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .filter(Boolean)
    .filter((file) => !allowedLaterFeatureFiles.has(file));

  assert.equal(
    changed.some((file) => file.startsWith("migrations/")),
    false,
  );
  for (const prefix of [
    "app/api/payment/",
    "app/api/receipt/",
    "app/api/otp/",
    "app/api/verify-otp/",
    "utils/auth",
    "lib/lmsPrivateStorage",
  ]) {
    assert.equal(
      changed.some((file) => file.startsWith(prefix)),
      false,
      `${prefix} must remain unchanged`,
    );
  }
});
