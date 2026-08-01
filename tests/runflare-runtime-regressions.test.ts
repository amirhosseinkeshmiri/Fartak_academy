import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");
const manager = read("features/lms/tasks/TaskFileManager.tsx");
const adminEdit = read(
  "app/(admin)/admin/lms/courses/[id]/chapters/[chapterId]/tasks/[taskId]/edit/page.tsx",
);
const adminNew = read(
  "app/(admin)/admin/lms/courses/[id]/chapters/[chapterId]/tasks/new/page.tsx",
);
const teacherChapter = read(
  "app/(lmsPortal)/lms/teacher/chapters/[chapterId]/page.tsx",
);

test("task pages pass no event handler from a Server Component", () => {
  assert.doesNotMatch(adminEdit, /onClick=|onChange=|onSubmit=/);
  assert.doesNotMatch(adminNew, /onClick=|onChange=|onSubmit=/);
  assert.match(adminEdit, /<TaskFileManager/);
});

test("interactive upload and delete controls live in a Client Component", () => {
  assert.match(manager, /^"use client"/);
  assert.match(manager, /onClick=\{\(\) => inputRef\.current\?\.click\(\)\}/);
  assert.match(manager, /onChange=\{\(event\) => void upload/);
  assert.match(manager, /confirm\("این فایل تکلیف حذف شود؟"\)/);
  assert.match(manager, /onClick=\{\(\) => void remove\(file\.id\)\}/);
  assert.match(manager, /disabled=\{pending\}/);
});

test("task-file metadata crossing the boundary is explicitly serializable", () => {
  for (const source of [adminEdit, teacherChapter]) {
    assert.match(source, /serializableTaskFiles/);
    for (const field of [
      "id",
      "task_id",
      "original_name",
      "mime_type",
      "size_bytes",
      "created_at",
    ]) {
      assert.match(source, new RegExp(`${field}: file\\.${field}`));
    }
  }
  assert.equal(adminEdit.includes("new Date("), false);
  assert.doesNotMatch(adminEdit, /BigInt|icon:|render:|callback:/);
});

test("admin and assigned-teacher task-file controls remain available", () => {
  assert.match(adminEdit, /<TaskFileManager/);
  assert.match(teacherChapter, /<TaskFileManager/);
  const route = read("app/api/lms/tasks/[taskId]/files/route.ts");
  assert.match(route, /assertTaskAccess\(taskId\)/);
  assert.match(
    route,
    /session\.role !== "admin" && session\.role !== "teacher"/,
  );
});

test("teacher and mentor assignment mutations share strict origin validation", () => {
  for (const route of [
    "app/api/lms/admin/assignments/teacher/route.ts",
    "app/api/lms/admin/assignments/teacher/[id]/route.ts",
    "app/api/lms/admin/assignments/mentor/route.ts",
    "app/api/lms/admin/assignments/mentor/[id]/route.ts",
  ]) {
    assert.match(read(route), /isTrustedSameOriginMutation\(req\)/);
  }
});

test("runtime fixes leave frozen systems and schema unchanged", () => {
  const allowedLaterFeatureFiles = new Set([
    "app/api/payment/route.ts",
    "app/api/receipt/route.ts",
    "app/(main)/toana/page.tsx",
    "migrations/023_users_info_innovation_fund_answer.sql",
    "migrations/024_cart_price_quote_snapshot.sql",
  ]);
  const changed = execFileSync("git", ["diff", "--name-only", "HEAD"], {
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .filter((file) => file && !allowedLaterFeatureFiles.has(file))
    .join("\n");
  for (const path of [
    "app/api/payment/",
    "app/api/receipt/",
    "app/api/otp/",
    "app/(main)/toana/",
    "migrations/",
    "utils/lmsPrivateStorage.ts",
  ]) {
    assert.equal(changed.includes(path), false, path);
  }
});
