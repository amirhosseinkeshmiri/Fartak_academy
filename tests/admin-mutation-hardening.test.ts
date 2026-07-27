import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  isValidIranianMobile,
  normalizeIranianPhone,
} from "../lib/adminMutation.ts";

const mentorAssignment = readFileSync(
  "data-layer/lms/assignments/assignMentorToStudent.ts",
  "utf8",
);
const teacherAssignment = readFileSync(
  "data-layer/lms/assignments/assignTeacherToChapter.ts",
  "utf8",
);
const enrollmentMutation = readFileSync(
  "data-layer/lms/admin/adminLmsEnrollments.ts",
  "utf8",
);
const confirmButton = readFileSync(
  "features/admin/ui/ConfirmSubmitButton.tsx",
  "utf8",
);

test("admin mobile validation accepts Persian digits after normalization", () => {
  assert.equal(normalizeIranianPhone(" ۰۹۱۲۱۲۳۴۵۶۷ "), "09121234567");
  assert.equal(isValidIranianMobile("09121234567"), true);
  assert.equal(isValidIranianMobile("9121234567"), false);
  assert.equal(isValidIranianMobile("0912123456"), false);
});

test("mentor verification, assignment, and chat creation are atomic", () => {
  assert.match(mentorAssignment, /await client\.query\("BEGIN"\)/);
  assert.match(mentorAssignment, /mentorRole !== "mentor"/);
  assert.doesNotMatch(mentorAssignment, /UPDATE users SET role = 'mentor'/);
  assert.match(mentorAssignment, /INSERT INTO lms_mentor_student_assignments/);
  assert.match(mentorAssignment, /INSERT INTO lms_chat_sessions/);
  assert.match(mentorAssignment, /await client\.query\("COMMIT"\)/);
  assert.match(mentorAssignment, /await client\.query\("ROLLBACK"\)/);

  const begin = mentorAssignment.indexOf('client.query("BEGIN")');
  const verification = mentorAssignment.indexOf('mentorRole !== "mentor"');
  const assignment = mentorAssignment.indexOf(
    "INSERT INTO lms_mentor_student_assignments",
  );
  const chat = mentorAssignment.indexOf("INSERT INTO lms_chat_sessions");
  const commit = mentorAssignment.indexOf('client.query("COMMIT")');
  assert.ok(
    begin < verification &&
      verification < assignment &&
      assignment < chat &&
      chat < commit,
  );
});

test("assignment mutations validate identifiers and keep database errors private", () => {
  for (const source of [mentorAssignment, teacherAssignment]) {
    assert.match(source, /isCanonicalUuid/);
    assert.match(source, /code: "DATABASE_ERROR"/);
    assert.doesNotMatch(source, /error:\s*error instanceof Error/);
  }
});

test("educational access is idempotent and reports an existing record", () => {
  assert.match(
    enrollmentMutation,
    /ON CONFLICT \(user_id, course_id\) DO NOTHING\s+RETURNING id/,
  );
  assert.match(enrollmentMutation, /inserted\.rowCount === 1/);
  assert.match(enrollmentMutation, /code: created \? undefined : "ALREADY_EXISTS"/);
  assert.match(enrollmentMutation, /isValidIranianMobile/);
  assert.match(enrollmentMutation, /isCanonicalUuid\(courseId\)/);
  assert.doesNotMatch(
    enrollmentMutation,
    /return\s*\{\s*error:\s*err instanceof Error/,
  );
});

test("confirmed destructive submits become disabled while pending", () => {
  assert.match(confirmButton, /useFormStatus\(\)/);
  assert.match(confirmButton, /disabled=\{pending\}/);
  assert.match(confirmButton, /window\.confirm\(confirmation\)/);

  for (const file of [
    "features/admin/blog/DeletePostButton.tsx",
    "features/admin/discounts/DeleteDiscountButton.tsx",
    "features/lms/admin/chapters/DeleteChapterButton.tsx",
    "features/lms/admin/courses/DeleteLmsCourseButton.tsx",
  ]) {
    assert.match(readFileSync(file, "utf8"), /ConfirmMutationForm/);
  }
});
