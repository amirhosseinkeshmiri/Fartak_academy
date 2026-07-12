import { db } from "@/utils/db";
import { requireAuth } from "@/utils/authGuard";
import { SessionPayload } from "@/data-layer/user/getSession";

// ── Helpers ──────────────────────────────────────────────────────────────────

async function isLmsEnrolled(userId: string, courseId: string): Promise<boolean> {
  const result = await db.query(
    `SELECT 1 FROM lms_enrollments WHERE user_id = $1 AND course_id = $2 LIMIT 1`,
    [userId, courseId]
  );
  return result.rowCount !== null && result.rowCount > 0;
}

async function isTeacherAssignedToChapter(
  teacherId: string,
  chapterId: string
): Promise<boolean> {
  const result = await db.query(
    `SELECT 1 FROM lms_teacher_chapter_assignments
      WHERE teacher_id = $1 AND chapter_id = $2 LIMIT 1`,
    [teacherId, chapterId]
  );
  return result.rowCount !== null && result.rowCount > 0;
}

async function isTeacherAssignedToCourse(
  teacherId: string,
  courseId: string
): Promise<boolean> {
  const result = await db.query(
    `SELECT 1 FROM lms_teacher_chapter_assignments tca
       JOIN lms_chapters c ON c.id = tca.chapter_id
      WHERE tca.teacher_id = $1 AND c.course_id = $2 LIMIT 1`,
    [teacherId, courseId]
  );
  return result.rowCount !== null && result.rowCount > 0;
}

async function isMentorAssignedToStudent(
  mentorId: string,
  studentId: string,
  courseId?: string
): Promise<boolean> {
  if (courseId) {
    const result = await db.query(
      `SELECT 1 FROM lms_mentor_student_assignments
        WHERE mentor_id = $1 AND student_id = $2 AND course_id = $3 LIMIT 1`,
      [mentorId, studentId, courseId]
    );
    return result.rowCount !== null && result.rowCount > 0;
  }
  const result = await db.query(
    `SELECT 1 FROM lms_mentor_student_assignments
      WHERE mentor_id = $1 AND student_id = $2 LIMIT 1`,
    [mentorId, studentId]
  );
  return result.rowCount !== null && result.rowCount > 0;
}

async function isMentorAssignedToCourse(
  mentorId: string,
  courseId: string
): Promise<boolean> {
  const result = await db.query(
    `SELECT 1 FROM lms_mentor_student_assignments
      WHERE mentor_id = $1 AND course_id = $2 LIMIT 1`,
    [mentorId, courseId]
  );
  return result.rowCount !== null && result.rowCount > 0;
}

// ── Public RBAC assertions ────────────────────────────────────────────────────

/**
 * Asserts that the caller may view chapters/lessons for `courseId`.
 * - Admin: always allowed.
 * - Teacher: must have at least one chapter assigned in this course.
 * - Mentor: must have at least one student assigned in this course.
 * - User: must be enrolled in this course.
 */
export async function assertLmsAccess(courseId: string): Promise<SessionPayload> {
  const session = await requireAuth();

  if (session.role === "admin") return session;

  if (session.role === "teacher") {
    const ok = await isTeacherAssignedToCourse(session.user_id, courseId);
    if (!ok) throw new Error("Forbidden: not assigned to this course");
    return session;
  }

  if (session.role === "mentor") {
    const ok = await isMentorAssignedToCourse(session.user_id, courseId);
    if (!ok) throw new Error("Forbidden: not assigned to this course");
    return session;
  }

  // role === "user"
  const enrolled = await isLmsEnrolled(session.user_id, courseId);
  if (!enrolled) throw new Error("Forbidden: not enrolled in this course");
  return session;
}

/**
 * Asserts the caller is a teacher assigned to `chapterId` (or admin).
 * Use this before any teacher-specific action on a chapter.
 */
export async function assertTeacherForChapter(chapterId: string): Promise<SessionPayload> {
  const session = await requireAuth();

  if (session.role === "admin") return session;

  if (session.role !== "teacher") {
    throw new Error("Forbidden: teacher role required");
  }

  const ok = await isTeacherAssignedToChapter(session.user_id, chapterId);
  if (!ok) throw new Error("Forbidden: not assigned to this chapter");
  return session;
}

/**
 * Asserts the caller is a mentor assigned to `studentId` (optionally scoped to `courseId`),
 * or admin.
 * Use this before any mentor-specific action involving a student.
 */
export async function assertMentorForStudent(
  studentId: string,
  courseId?: string
): Promise<SessionPayload> {
  const session = await requireAuth();

  if (session.role === "admin") return session;

  if (session.role !== "mentor") {
    throw new Error("Forbidden: mentor role required");
  }

  const ok = await isMentorAssignedToStudent(session.user_id, studentId, courseId);
  if (!ok) throw new Error("Forbidden: not assigned to this student");
  return session;
}

/**
 * Asserts caller can see their own data only (or admin can see anyone).
 * Use for profile-style endpoints.
 */
export async function assertSelfOrAdmin(targetUserId: string): Promise<SessionPayload> {
  const session = await requireAuth();
  if (session.role === "admin") return session;
  if (session.user_id !== targetUserId) {
    throw new Error("Forbidden: access denied");
  }
  return session;
}

/**
 * Asserts the caller may access task submissions for `taskId`.
 * Admin: always. Teacher: must be assigned to the chapter the task belongs to.
 * Student: may only read their own submission (caller enforces this).
 */
export async function assertTaskAccess(
  taskId: string
): Promise<{ session: SessionPayload; chapterId: string; courseId: string }> {
  const session = await requireAuth();

  const row = await db.query<{ chapter_id: string; course_id: string }>(
    `SELECT t.chapter_id, ch.course_id
       FROM lms_tasks t
       JOIN lms_chapters ch ON ch.id = t.chapter_id
      WHERE t.id = $1`,
    [taskId]
  );
  const task = row.rows[0];
  if (!task) throw new Error("Task not found");

  if (session.role === "admin") {
    return { session, chapterId: task.chapter_id, courseId: task.course_id };
  }

  if (session.role === "teacher") {
    const ok = await isTeacherAssignedToChapter(session.user_id, task.chapter_id);
    if (!ok) throw new Error("Forbidden: not assigned to this chapter's task");
    return { session, chapterId: task.chapter_id, courseId: task.course_id };
  }

  if (session.role === "user") {
    const enrolled = await isLmsEnrolled(session.user_id, task.course_id);
    if (!enrolled) throw new Error("Forbidden: not enrolled in this course");
    return { session, chapterId: task.chapter_id, courseId: task.course_id };
  }

  throw new Error("Forbidden");
}

/**
 * Asserts the caller is a participant in a chat session (mentor or student),
 * or is an admin.
 * Returns the session and the chat session row.
 */
export async function assertChatAccess(
  sessionId: string
): Promise<{ session: SessionPayload; mentorId: string; studentId: string; courseId: string }> {
  const session = await requireAuth();

  const row = await db.query<{ mentor_id: string; student_id: string; course_id: string }>(
    `SELECT mentor_id, student_id, course_id FROM lms_chat_sessions WHERE id = $1`,
    [sessionId]
  );
  const chat = row.rows[0];
  if (!chat) throw new Error("Chat session not found");

  if (session.role === "admin") {
    return { session, mentorId: chat.mentor_id, studentId: chat.student_id, courseId: chat.course_id };
  }

  const isMentor  = session.role === "mentor"  && chat.mentor_id  === session.user_id;
  const isStudent = session.role === "user"     && chat.student_id === session.user_id;

  if (!isMentor && !isStudent) {
    throw new Error("Forbidden: not a participant in this chat session");
  }

  return { session, mentorId: chat.mentor_id, studentId: chat.student_id, courseId: chat.course_id };
}
