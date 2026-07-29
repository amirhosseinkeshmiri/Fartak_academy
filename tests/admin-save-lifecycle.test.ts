import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { safelyParseMutationResponse } from "../lib/clientMutation.ts";

const read = (path: string) => readFileSync(path, "utf8");
const schedule = read("features/lms/admin/schedule/ScheduleManager.tsx");
const chapterTeacher = read(
  "features/lms/admin/chapters/ChapterTeacherAssign.tsx",
);
const mentor = read(
  "features/lms/admin/assignments/MentorStudentAssignmentControl.tsx",
);
const courseEdit = read("features/admin/courses/CourseEditForm.tsx");
const lmsCourseEdit = read("features/lms/admin/courses/LmsCourseEditForm.tsx");
const chapterForm = read("features/lms/admin/chapters/ChapterForm.tsx");
const blogForm = read("features/admin/blog/BlogPostForm.tsx");
const profile = read("features/dashboard/profile/hooks/useUserForm.ts");
const taskEdit = read(
  "app/(admin)/admin/lms/courses/[id]/chapters/[chapterId]/tasks/[taskId]/edit/page.tsx",
);
const submitButton = read("features/admin/ui/AdminSubmitButton.tsx");

test("safe mutation parsing accepts JSON and tolerates empty or non-JSON responses", async () => {
  const json = await safelyParseMutationResponse(
    new Response(JSON.stringify({ success: true, message: "ثبت شد" }), {
      headers: { "content-type": "application/json" },
    }),
  );
  assert.deepEqual(json, { success: true, message: "ثبت شد" });
  assert.deepEqual(await safelyParseMutationResponse(new Response("")), {});
  assert.deepEqual(
    await safelyParseMutationResponse(
      new Response("<html>error</html>", {
        status: 500,
        headers: { "content-type": "text/html" },
      }),
    ),
    {},
  );
  assert.deepEqual(
    await safelyParseMutationResponse(
      new Response("{", {
        status: 500,
        headers: { "content-type": "application/json" },
      }),
    ),
    {},
  );
});

test("API mutation controls own network pending state and always release it", () => {
  for (const source of [schedule, chapterTeacher, mentor]) {
    assert.doesNotMatch(source, /startTransition\(async/);
    assert.match(source, /setPending\(true\)|setIsPending\(true\)/);
    assert.match(source, /finally\s*\{/);
    assert.match(source, /setPending\(false\)|setIsPending\(false\)/);
    assert.match(source, /safelyParseMutationResponse/);
    assert.match(source, /router\.refresh\(\)/);
    assert.doesNotMatch(source, /await\s+router\.refresh\(\)/);
  }
});

test("course, chapter, and blog saves release pending on success and failure", () => {
  for (const source of [courseEdit, lmsCourseEdit, chapterForm, blogForm]) {
    assert.doesNotMatch(source, /useTransition|startTransition/);
    assert.match(source, /if \(isPending\) return/);
    assert.match(source, /try\s*\{/);
    assert.match(source, /catch\s*\{/);
    assert.match(source, /finally\s*\{/);
    assert.match(source, /setIsPending\(false\)/);
    assert.match(source, /role="alert"/);
  }
});

test("profile save reports failure and releases loading", () => {
  assert.match(profile, /if \(!user \|\| loading\) return/);
  assert.match(profile, /toast\.error/);
  assert.match(profile, /finally\s*\{\s*setLoading\(false\)/);
  assert.doesNotMatch(profile, /window\.location\.reload/);
});

test("task Server Action pending state is scoped to its own form", () => {
  assert.match(
    taskEdit,
    /<AdminSubmitButton pendingLabel="در حال ذخیره\.\.\.">/,
  );
  assert.match(submitButton, /useFormStatus\(\)/);
  assert.match(submitButton, /disabled=\{pending\}/);
});

test("schedule, teacher, and mentor prevent repeated active requests", () => {
  assert.match(schedule, /if \(pending\) return/);
  assert.match(chapterTeacher, /if \(!selected \|\| isPending\) return/);
  assert.match(mentor, /if \(!selected \|\| pending\) return/);
});
