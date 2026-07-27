import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const assignmentAction = readFileSync(
  "data-layer/lms/assignments/assignMentorToStudent.ts",
  "utf8",
);
const adminData = readFileSync(
  "data-layer/lms/assignments/mentorCommunicationAdmin.ts",
  "utf8",
);
const control = readFileSync(
  "features/lms/admin/assignments/MentorStudentAssignmentControl.tsx",
  "utf8",
);

test("mentor assignment validates enrollment and never promotes an account", () => {
  assert.match(assignmentAction, /SELECT 1 FROM lms_enrollments/);
  assert.match(assignmentAction, /mentorRole !== "mentor"/);
  assert.doesNotMatch(assignmentAction, /UPDATE users SET role = 'mentor'/);
});

test("mentor assignment and chat creation share one idempotent transaction", () => {
  assert.match(assignmentAction, /BEGIN/);
  assert.match(assignmentAction, /pg_advisory_xact_lock/);
  assert.match(assignmentAction, /ON CONFLICT \(student_id, course_id\)/);
  assert.match(
    assignmentAction,
    /ON CONFLICT \(mentor_id, student_id, course_id\)\s+DO UPDATE/,
  );
  assert.match(assignmentAction, /COMMIT/);
  assert.match(assignmentAction, /session_id/);
});

test("mentor candidates are role-filtered, searchable, and bounded", () => {
  assert.match(adminData, /users\.role = 'mentor'/);
  assert.match(adminData, /info\.email ILIKE \$1/);
  assert.match(adminData, /LIMIT 25/);
  assert.match(control, /currentMentor[\s\S]*\.\.\.rows/);
  assert.match(control, /setTimeout/);
});

test("course workspace student assignments are bounded and paginated", () => {
  assert.match(adminData, /WHERE enrollment\.course_id = \$1/);
  assert.match(adminData, /LIMIT 21 OFFSET \$2/);
});
