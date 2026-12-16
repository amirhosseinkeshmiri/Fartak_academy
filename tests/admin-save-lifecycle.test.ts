import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { safelyParseMutationResponse } from "../lib/clientMutation.ts";
import {
  INNOVATION_FUND_ANSWER_REQUIRED_MESSAGE,
  INNOVATION_FUND_SIGNUP_MODEL,
  innovationFundAnswerForSave,
} from "../lib/signupModels.ts";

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
const userInfoRoute = read("app/api/user-info/route.ts");
const addUser = read("data-layer/user/addUser.ts");
const profileFields = read("features/dashboard/profile/UserFormFields.tsx");
const profileLoader = read("data-layer/user/getUser.ts");
const userInfoType = read("types/userInfo.ts");
const innovationFundMigration = read(
  "migrations/023_users_info_innovation_fund_answer.sql",
);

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

test("profile client and route share a structured POST contract", () => {
  assert.match(addUser, /fetch\("\/api\/user-info"/);
  assert.match(addUser, /method: "POST"/);
  assert.match(addUser, /result\?\.success !== true/);
  assert.match(userInfoRoute, /export async function GET\(\)/);
  assert.match(userInfoRoute, /export async function POST\(req: Request\)/);
  assert.match(
    userInfoRoute,
    /success: true, message: "اطلاعات با موفقیت ذخیره شد\."/,
  );
});

test("profile save uses one typed upsert for existing and missing rows", () => {
  assert.match(userInfoRoute, /INSERT INTO users_info/);
  assert.match(userInfoRoute, /\$1::uuid/);
  assert.match(userInfoRoute, /\$6::smallint/);
  assert.match(userInfoRoute, /ON CONFLICT \(user_id\) DO UPDATE SET/);
  assert.doesNotMatch(userInfoRoute, /insert_user_info\(/);
  assert.doesNotMatch(
    userInfoRoute,
    /UPDATE users_info[\s\S]+INSERT INTO users_info/,
  );
});

test("profile diagnostics expose stages and PostgreSQL code but no personal values", () => {
  for (const stage of [
    "authenticated",
    "invalid-json",
    "validation-failed",
    "validation-complete",
    "database-complete",
    "database-error",
  ]) {
    assert.match(userInfoRoute, new RegExp(stage));
  }
  assert.match(userInfoRoute, /postgresErrorCode/);
  assert.doesNotMatch(
    userInfoRoute,
    /error instanceof Error \? error\.message/,
  );
  assert.doesNotMatch(userInfoRoute, /console\.(?:info|error)\([^\n]*phone/);
});

test("profile uniqueness diagnostics log only the safe constraint identifier", () => {
  assert.match(userInfoRoute, /postgresConstraintName/);
  assert.match(
    userInfoRoute,
    /code === "23505" \? postgresConstraintName\(error\)/,
  );
  assert.doesNotMatch(userInfoRoute, /error\.detail|error\.message/);
});

test("innovation fund option and question use one Persian canonical value", () => {
  assert.equal(INNOVATION_FUND_SIGNUP_MODEL, "صندوق نوآوری و شکوفایی");
  assert.match(profileFields, /SIGNUP_MODEL_OPTIONS\.map/);
  assert.match(profileFields, /showInnovationFundQuestion/);
  assert.match(profileFields, /INNOVATION_FUND_QUESTION/);
  assert.match(profileFields, /<textarea/);
  assert.match(profileFields, /aria-invalid=/);
  assert.match(profileFields, /aria-describedby=/);
});

test("conditional answer validation trims, rejects empty, and clears other models", () => {
  assert.deepEqual(innovationFundAnswerForSave("آزاد", " پاسخ قدیمی "), {
    success: true,
    value: null,
  });
  assert.deepEqual(
    innovationFundAnswerForSave(INNOVATION_FUND_SIGNUP_MODEL, "   "),
    { success: false, message: INNOVATION_FUND_ANSWER_REQUIRED_MESSAGE },
  );
  assert.deepEqual(
    innovationFundAnswerForSave(INNOVATION_FUND_SIGNUP_MODEL, "  پاسخ معتبر  "),
    { success: true, value: "پاسخ معتبر" },
  );
});

test("profile upsert persists the conditional answer and returns field errors", () => {
  assert.match(userInfoRoute, /innovationFundAnswerForSave/);
  assert.match(userInfoRoute, /field[\s\S]*innovation_fund_answer/);
  assert.match(userInfoRoute, /innovation_fund_answer, registered_at/);
  assert.match(
    userInfoRoute,
    /innovation_fund_answer = EXCLUDED\.innovation_fund_answer/,
  );
  assert.doesNotMatch(userInfoRoute, /insert_user_info\(/);
});

test("profile loading and types preserve nullable existing answers", () => {
  assert.match(profileLoader, /innovation_fund_answer: null/g);
  assert.match(userInfoType, /innovation_fund_answer\?: string \| null/);
  assert.match(profile, /res\.innovation_fund_answer \?\? ""/);
});

test("innovation fund migration is additive and reversible", () => {
  assert.match(
    innovationFundMigration,
    /ADD COLUMN IF NOT EXISTS innovation_fund_answer TEXT NULL/,
  );
  assert.match(
    innovationFundMigration,
    /DROP COLUMN IF EXISTS innovation_fund_answer/,
  );
  assert.doesNotMatch(innovationFundMigration, /UPDATE users_info|DELETE FROM/);
});
