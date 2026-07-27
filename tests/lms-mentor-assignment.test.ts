import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const mentorPage = readFileSync(
  "app/(admin)/admin/lms/assignments/mentor/page.tsx",
  "utf8",
);
const mentorForm = readFileSync(
  "features/lms/admin/assignments/MentorAssignmentForm.tsx",
  "utf8",
);
const assignmentAction = readFileSync(
  "data-layer/lms/assignments/assignMentorToStudent.ts",
  "utf8",
);
const enrollmentPage = readFileSync(
  "app/(admin)/admin/lms/enrollments/page.tsx",
  "utf8",
);

test("Tavana mentor candidates come from published LMS enrollments", () => {
  assert.match(mentorPage, /FROM lms_enrollments e/);
  assert.match(mentorPage, /JOIN lms_courses lc ON lc\.id = e\.course_id/);
  assert.match(mentorPage, /JOIN users u ON u\.id = e\.user_id::uuid/);
  assert.match(mentorPage, /lc\.program_key = 'tavana'/);
  assert.match(mentorPage, /lc\.status = 'published'/);
  assert.doesNotMatch(mentorPage, /NOT EXISTS[\s\S]+lms_mentor_student_assignments/);
});

test("student choices follow the selected LMS course and explain an empty course", () => {
  assert.match(
    mentorForm,
    /students\.filter\(\s*\(student\) => student\.course_id === courseId/,
  );
  assert.match(mentorForm, /setCourseId\(event\.target\.value\)/);
  assert.match(mentorForm, /setStudentId\(""\)/);
  assert.match(
    mentorForm,
    /disabled=\{!hasSelectedCourse \|\| !hasEligibleStudents\}/,
  );
  assert.match(
    mentorForm,
    /\/admin\/lms\/enrollments\?courseId=\$\{encodeURIComponent\(courseId\)\}/,
  );
  assert.match(
    mentorForm,
    /disabled=\{pending \|\| !mentorId \|\| !courseId \|\| !studentId\}/,
  );
  assert.match(mentorForm, /<AdminAlert tone=\{state\.status\}/);
});

test("invalid enrollment cannot promote a mentor account", () => {
  const enrollmentCheck = assignmentAction.indexOf(
    "SELECT 1 FROM lms_enrollments",
  );
  const mentorPromotion = assignmentAction.indexOf(
    "UPDATE users SET role = 'mentor'",
  );

  assert.ok(enrollmentCheck >= 0);
  assert.ok(mentorPromotion > enrollmentCheck);
});

test("the enrollment handoff preserves the selected LMS course", () => {
  assert.match(enrollmentPage, /initialCourseId=\{courseId\}/);
  const enrollmentForm = readFileSync(
    "features/lms/admin/enrollments/EnrollmentAccessForm.tsx",
    "utf8",
  );
  assert.match(enrollmentForm, /useState\(initialCourseId\)/);
});
