import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getAdminStatusPresentation } from "../lib/adminStatus.ts";

const adminUi = readFileSync("features/admin/ui/AdminPage.tsx", "utf8");
const button = readFileSync("components/ui/button.tsx", "utf8");
const workspaceNavigation = readFileSync(
  "features/admin/courses/workspace/CourseWorkspaceNavigation.tsx",
  "utf8",
);

test("button system exposes required variants and accessible sizes", () => {
  for (const variant of [
    "primary",
    "secondary",
    "outline",
    "ghost",
    "destructive",
    "link",
  ]) {
    assert.match(button, new RegExp(`${variant}:`));
  }
  for (const size of ["default", "sm", "lg", "icon"]) {
    assert.match(button, new RegExp(`\\b${size}:\\s*"`));
  }
});

test("administrator status presentation is centralized and Persian", () => {
  assert.deepEqual(getAdminStatusPresentation("published"), {
    label: "منتشرشده",
    tone: "success",
  });
  assert.deepEqual(getAdminStatusPresentation("rejected"), {
    label: "ردشده",
    tone: "danger",
  });
  assert.equal(getAdminStatusPresentation("unknown").tone, "neutral");
  assert.match(adminUi, /getAdminStatusPresentation/);
});

test("shared tables are named keyboard-scrollable regions", () => {
  assert.match(adminUi, /role="region"/);
  assert.match(adminUi, /aria-label=\{label \?\? "جدول اطلاعات"\}/);
  assert.match(adminUi, /tabIndex=\{0\}/);
  assert.match(adminUi, /overflow-x-auto/);
});

test("shared fields provide visible optional and required semantics", () => {
  assert.match(adminUi, /export function AdminField/);
  assert.match(adminUi, /htmlFor=\{htmlFor\}/);
  assert.match(adminUi, /aria-hidden="true"/);
  assert.match(adminUi, /\(اختیاری\)/);

  const enrollment = readFileSync(
    "features/lms/admin/enrollments/EnrollmentAccessForm.tsx",
    "utf8",
  );
  assert.match(enrollment, /id="enrollment-phone"/);
  assert.match(enrollment, /aria-describedby="enrollment-phone-description"/);
});

test("workspace route navigation stays active, focusable, and mobile-scrollable", () => {
  assert.match(workspaceNavigation, /aria-current=\{active \? "page"/);
  assert.match(workspaceNavigation, /overflow-x-auto/);
  assert.match(workspaceNavigation, /min-h-10/);
  assert.match(workspaceNavigation, /focus-visible:ring-2/);
});

test("shared presentation components remain free of business and data access", () => {
  for (const file of [
    "features/admin/ui/AdminPage.tsx",
    "features/admin/ui/ConfirmMutationForm.tsx",
    "features/admin/courses/workspace/CourseWorkspaceNavigation.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /@\/utils\/db|data-layer\/|db\.query/);
  }
});

test("principal polished pages avoid nested link and button controls", () => {
  for (const file of [
    "app/(admin)/admin/courses/page.tsx",
    "app/(admin)/admin/blog/page.tsx",
    "app/(admin)/admin/blog/reviews/page.tsx",
    "app/(admin)/admin/orders/page.tsx",
    "app/(admin)/admin/lms/courses/page.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /<Link[^>]*>\s*<Button/);
  }
});

test("new shared UI introduces no placeholder destinations", () => {
  for (const file of [
    "features/admin/ui/AdminPage.tsx",
    "features/admin/courses/workspace/CourseWorkspaceUI.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /href=["']#["']|TODO_ROUTE|placeholder-route/);
  }
});
