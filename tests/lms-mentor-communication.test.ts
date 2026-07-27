import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  canAccessLmsChat,
  canSendLmsChatMessage,
  type ChatAccessFacts,
} from "../lib/lmsCommunication.ts";

const mentor = "11111111-1111-4111-8111-111111111111";
const student = "22222222-2222-4222-8222-222222222222";
const facts: ChatAccessFacts = {
  role: "mentor",
  userId: mentor,
  conversationType: "mentor_student",
  mentorId: mentor,
  studentId: student,
  teacherId: null,
  mentorCurrentlyAssigned: true,
  teacherCurrentlyAssigned: false,
};
const sessions = readFileSync("data-layer/lms/chat/getChatSessions.ts", "utf8");
const rbac = readFileSync("utils/lmsRbac.ts", "utf8");
const assignment = readFileSync(
  "data-layer/lms/assignments/assignMentorToStudent.ts",
  "utf8",
);
const messages = readFileSync(
  "app/api/lms/chat/sessions/[sessionId]/messages/route.ts",
  "utf8",
);
const upload = readFileSync(
  "app/api/lms/chat/sessions/[sessionId]/files/route.ts",
  "utf8",
);
const download = readFileSync(
  "app/api/lms/chat/sessions/[sessionId]/files/[fileName]/route.ts",
  "utf8",
);

test("current exact relationship grants mentor view and send", () => {
  assert.equal(canAccessLmsChat(facts), true);
  assert.equal(canSendLmsChatMessage(facts), true);
});

test("former mentor immediately loses view and send", () => {
  const former = { ...facts, mentorCurrentlyAssigned: false };
  assert.equal(canAccessLmsChat(former), false);
  assert.equal(canSendLmsChatMessage(former), false);
});

test("student retains historical view but cannot send", () => {
  const history = {
    ...facts,
    role: "user" as const,
    userId: student,
    mentorCurrentlyAssigned: false,
  };
  assert.equal(canAccessLmsChat(history), true);
  assert.equal(canSendLmsChatMessage(history), false);
});

test("admin can inspect but cannot impersonate a participant", () => {
  const admin = { ...facts, role: "admin" as const, userId: "admin" };
  assert.equal(canAccessLmsChat(admin), true);
  assert.equal(canSendLmsChatMessage(admin), false);
});

test("authorization derives exact mentor, student, and course relationship", () => {
  assert.match(rbac, /msa\.mentor_id = s\.mentor_id/);
  assert.match(rbac, /msa\.student_id = s\.student_id/);
  assert.match(rbac, /msa\.course_id = s\.course_id/);
  assert.match(rbac, /assertChatSendAccess/);
});

test("assignment is one-per-student/course and session creation is idempotent", () => {
  assert.match(assignment, /ON CONFLICT \(student_id, course_id\)/);
  assert.match(assignment, /ON CONFLICT \(mentor_id, student_id, course_id\)/);
  assert.match(assignment, /pg_advisory_xact_lock/);
});

test("mentor inbox includes only exact current student relationships", () => {
  assert.match(sessions, /msa\.mentor_id = \$2/);
  assert.match(sessions, /msa\.student_id = s\.student_id/);
  assert.match(sessions, /msa\.course_id = s\.course_id/);
});

test("student inbox includes history and prioritizes active sessions", () => {
  assert.match(sessions, /WHERE s\.student_id = \$2/);
  assert.match(sessions, /ORDER BY is_active DESC/);
});

test("inbox is bounded and does not load message history", () => {
  assert.match(sessions, /LIMIT \$3 OFFSET \$4/);
  assert.match(sessions, /LIMIT 1/);
  assert.doesNotMatch(sessions, /json_agg|array_agg/);
});

test("unread count is participant scoped and computed without N+1 queries", () => {
  assert.match(sessions, /message\.sender_id <> \$1/);
  assert.match(sessions, /message\.is_read = false/);
  assert.match(sessions, /LEFT JOIN LATERAL/);
});

test("reads allow history while sends and uploads require live access", () => {
  assert.match(messages, /GET[\s\S]+assertChatAccess\(sessionId\)/);
  assert.match(messages, /POST[\s\S]+assertChatSendAccess\(sessionId\)/);
  assert.match(upload, /assertChatSendAccess\(sessionId\)/);
  assert.match(download, /assertChatAccess\(sessionId\)/);
});

test("private attachment responses remain no-store and hide raw errors", () => {
  const storage = readFileSync("utils/lmsPrivateStorage.ts", "utf8");
  assert.match(download, /privateFileResponse\(buffer, fileName\)/);
  assert.match(storage, /private, no-store/);
  assert.doesNotMatch(download, /message:\s*msg/);
  assert.doesNotMatch(upload, /message:\s*msg/);
});

test("mentor-teacher authorization remains relationship-specific", () => {
  const teacherChat = {
    ...facts,
    conversationType: "mentor_teacher" as const,
    teacherId: "33333333-3333-4333-8333-333333333333",
    teacherCurrentlyAssigned: true,
  };
  assert.equal(canAccessLmsChat(teacherChat), true);
  assert.equal(canAccessLmsChat({ ...teacherChat, teacherCurrentlyAssigned: false }), false);
});

test("central routes and legacy student redirects exist", () => {
  const inbox = readFileSync(
    "app/(userDashboard)/dashboard/messages/page.tsx",
    "utf8",
  );
  const legacy = readFileSync(
    "app/(userDashboard)/dashboard/lms/chat/page.tsx",
    "utf8",
  );
  assert.match(inbox, /pageSize: 21/);
  assert.match(inbox, /گفت‌وگوها/);
  assert.match(legacy, /redirect\(\"\/dashboard\/messages/);
});

test("historical conversation hides the composer and announces read-only state", () => {
  const chat = readFileSync("features/lms/chat/ChatInterface.tsx", "utf8");
  assert.match(chat, /readOnly/);
  assert.match(chat, /این گفت‌وگو به پایان رسیده است/);
  assert.match(chat, /role="log"/);
  assert.match(chat, /role="alert"/);
});
