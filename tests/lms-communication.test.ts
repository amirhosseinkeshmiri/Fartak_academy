import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  canAccessLmsChat,
  canSendLmsChatMessage,
  courseTeacherRoleAction,
  isCanonicalUuid,
  type ChatAccessFacts,
} from "../lib/lmsCommunication.ts";

const MENTOR_ID = "11111111-1111-4111-8111-111111111111";
const STUDENT_ID = "22222222-2222-4222-8222-222222222222";
const TEACHER_ID = "33333333-3333-4333-8333-333333333333";

const mentorTeacherFacts: ChatAccessFacts = {
  role: "mentor",
  userId: MENTOR_ID,
  conversationType: "mentor_teacher",
  mentorId: MENTOR_ID,
  studentId: null,
  teacherId: TEACHER_ID,
  mentorCurrentlyAssigned: true,
  teacherCurrentlyAssigned: true,
};

test("an existing user can be promoted for a course-teacher assignment", () => {
  assert.equal(courseTeacherRoleAction("user"), "promote");
  assert.equal(courseTeacherRoleAction("teacher"), "keep");
  assert.equal(courseTeacherRoleAction("admin"), "keep");
  assert.equal(courseTeacherRoleAction("mentor"), "reject");
});

test("the course-teacher API rejects unauthenticated and non-admin callers", () => {
  const route = readFileSync(
    "app/api/lms/admin/assignments/course-teacher/route.ts",
    "utf8",
  );
  assert.match(route, /if \(!session\)/);
  assert.match(route, /UNAUTHENTICATED/);
  assert.match(route, /session\.role !== "admin"/);
  assert.match(route, /FORBIDDEN/);
});

test("a mentor with both current course relationships can access teacher chat", () => {
  assert.equal(canAccessLmsChat(mentorTeacherFacts), true);
});

test("a mentor without a current course assignment cannot access teacher chat", () => {
  assert.equal(
    canAccessLmsChat({
      ...mentorTeacherFacts,
      mentorCurrentlyAssigned: false,
    }),
    false,
  );
});

test("the assigned teacher can view and reply to mentor chat", () => {
  assert.equal(
    canAccessLmsChat({
      ...mentorTeacherFacts,
      role: "teacher",
      userId: TEACHER_ID,
    }),
    true,
  );
});

test("an unassigned teacher cannot access a mentor-teacher conversation", () => {
  assert.equal(
    canAccessLmsChat({
      ...mentorTeacherFacts,
      role: "teacher",
      userId: TEACHER_ID,
      teacherCurrentlyAssigned: false,
    }),
    false,
  );
  assert.equal(
    canAccessLmsChat({
      ...mentorTeacherFacts,
      role: "teacher",
      userId: "44444444-4444-4444-8444-444444444444",
    }),
    false,
  );
});

test("students cannot access mentor-teacher conversations", () => {
  assert.equal(
    canAccessLmsChat({
      ...mentorTeacherFacts,
      role: "user",
      userId: STUDENT_ID,
    }),
    false,
  );
});

test("the migration prevents duplicate mentor-teacher sessions", () => {
  const migration = readFileSync(
    "migrations/020_lms_course_teacher_chat.sql",
    "utf8",
  );
  assert.match(
    migration,
    /UNIQUE INDEX IF NOT EXISTS uq_lms_chat_sessions_mentor_teacher/,
  );
  assert.match(
    migration,
    /ON lms_chat_sessions \(mentor_id, teacher_id, course_id\)/,
  );
  assert.match(migration, /WHERE conversation_type = 'mentor_teacher'/);
});

test("mentor-student history remains student-visible but revokes the former mentor", () => {
  const mentorStudent: ChatAccessFacts = {
    role: "mentor",
    userId: MENTOR_ID,
    conversationType: "mentor_student",
    mentorId: MENTOR_ID,
    studentId: STUDENT_ID,
    teacherId: null,
    mentorCurrentlyAssigned: false,
    teacherCurrentlyAssigned: false,
  };
  assert.equal(canAccessLmsChat(mentorStudent), false);
  assert.equal(
    canAccessLmsChat({
      ...mentorStudent,
      role: "user",
      userId: STUDENT_ID,
    }),
    true,
  );
  assert.equal(
    canSendLmsChatMessage({
      ...mentorStudent,
      role: "user",
      userId: STUDENT_ID,
    }),
    false,
  );
  assert.equal(
    canSendLmsChatMessage({
      ...mentorStudent,
      mentorCurrentlyAssigned: true,
    }),
    true,
  );
});

test("teacher replacement or removal revokes old conversation access", () => {
  assert.equal(
    canAccessLmsChat({
      ...mentorTeacherFacts,
      teacherCurrentlyAssigned: false,
    }),
    false,
  );
  assert.equal(
    canAccessLmsChat({
      ...mentorTeacherFacts,
      role: "teacher",
      userId: TEACHER_ID,
      teacherCurrentlyAssigned: false,
    }),
    false,
  );
});

test("invalid and non-canonical UUIDs are rejected", () => {
  assert.equal(isCanonicalUuid(MENTOR_ID), true);
  assert.equal(isCanonicalUuid("not-a-uuid"), false);
  assert.equal(isCanonicalUuid("11111111111141118111111111111111"), false);
  assert.equal(isCanonicalUuid("00000000-0000-0000-0000-000000000000"), false);
});

test("mentor-teacher creation derives both participants from server relationships", () => {
  const sessions = readFileSync(
    "data-layer/lms/chat/getChatSessions.ts",
    "utf8",
  );
  assert.match(
    sessions,
    /FROM lms_course_teacher_assignments cta/,
  );
  assert.match(
    sessions,
    /FROM lms_mentor_student_assignments msa/,
  );
  assert.match(
    sessions,
    /ON CONFLICT \(mentor_id, teacher_id, course_id\)/,
  );
  assert.doesNotMatch(
    sessions,
    /VALUES \(\$1, NULL, \$2, \$3, 'mentor_teacher'\)/,
  );
});

test("chat messages and attachments retain server-side session authorization", () => {
  for (const file of [
    "app/api/lms/chat/sessions/[sessionId]/messages/route.ts",
    "app/api/lms/chat/sessions/[sessionId]/files/route.ts",
    "app/api/lms/chat/sessions/[sessionId]/files/[fileName]/route.ts",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.match(source, /assertChat(?:Send)?Access\(sessionId\)/);
    assert.match(source, /isCanonicalUuid\(sessionId\)/);
  }
});
