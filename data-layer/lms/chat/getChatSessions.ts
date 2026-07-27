"use server";

import { db } from "@/utils/db";
import { requireAuth, requireMentor } from "@/utils/authGuard";
import {
  isCanonicalUuid,
  type LmsConversationType,
} from "@/lib/lmsCommunication";
import { assertMentorForStudent } from "@/utils/lmsRbac";

export type ChatSessionRow = {
  id: string;
  mentor_id: string;
  student_id: string | null;
  teacher_id: string | null;
  course_id: string;
  conversation_type: LmsConversationType;
  created_at: string;
  course_title: string;
  other_name: string;
  other_phone: string;
  unread_count: number;
  last_message: string | null;
  last_message_at: string | null;
  has_attachment: boolean;
  is_active: boolean;
};

export type MentorTeacherContact = {
  course_id: string;
  course_title: string;
  course_slug: string;
  teacher_id: string | null;
  teacher_name: string | null;
  teacher_phone: string | null;
  session_id: string | null;
};

function baseSelect(activeExpression: string) {
  return `
  SELECT
    s.id, s.mentor_id, s.student_id, s.teacher_id, s.course_id,
    s.conversation_type, s.created_at,
    lc.title AS course_title,
    COALESCE(other_ui.first_name || ' ' || other_ui.last_name, other_u.phone) AS other_name,
    other_u.phone AS other_phone,
    COALESCE(unread.count, 0)::int AS unread_count,
    latest.content AS last_message,
    latest.created_at::text AS last_message_at,
    (latest.file_url IS NOT NULL) AS has_attachment,
    (${activeExpression}) AS is_active
  FROM lms_chat_sessions s
  JOIN lms_courses lc ON lc.id = s.course_id
  LEFT JOIN LATERAL (
    SELECT message.content, message.file_url, message.created_at
      FROM lms_chat_messages message
     WHERE message.session_id = s.id
     ORDER BY message.created_at DESC, message.id DESC
     LIMIT 1
  ) latest ON TRUE
  LEFT JOIN LATERAL (
    SELECT COUNT(*)::int AS count
      FROM lms_chat_messages message
     WHERE message.session_id = s.id
       AND message.is_read = false
       AND message.sender_id <> $1
  ) unread ON TRUE
`;
}

export async function getChatSessions(options: {
  page?: number;
  pageSize?: number;
} = {}): Promise<ChatSessionRow[]> {
  const { user_id, role } = await requireAuth();
  const page = Math.max(1, Math.trunc(options.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.trunc(options.pageSize ?? 20)));
  const offset = (page - 1) * pageSize;

  if (role === "mentor") {
    // "other" is the student or the currently assigned course teacher.
    const r = await db.query<ChatSessionRow>(
      `${baseSelect("TRUE")}
       JOIN users other_u ON other_u.id = CASE
         WHEN s.conversation_type = 'mentor_teacher' THEN s.teacher_id
         ELSE s.student_id
       END
  LEFT JOIN users_info other_ui ON other_ui.user_id = other_u.id
      WHERE s.mentor_id = $2
        AND (
          (
            s.conversation_type = 'mentor_student'
            AND EXISTS (
              SELECT 1 FROM lms_mentor_student_assignments msa
               WHERE msa.mentor_id = $2
                 AND msa.student_id = s.student_id
                 AND msa.course_id = s.course_id
            )
          )
          OR (
            s.conversation_type = 'mentor_teacher'
            AND EXISTS (
              SELECT 1 FROM lms_mentor_student_assignments msa
               WHERE msa.mentor_id = $2 AND msa.course_id = s.course_id
            )
            AND EXISTS (
              SELECT 1 FROM lms_course_teacher_assignments cta
               WHERE cta.course_id = s.course_id
                 AND cta.teacher_id = s.teacher_id
            )
          )
        )
      ORDER BY last_message_at DESC NULLS LAST, s.created_at DESC, s.id
      LIMIT $3 OFFSET $4`,
      [user_id, user_id, pageSize, offset]
    );
    return r.rows;
  }

  if (role === "user") {
    // "other" is the mentor
    const r = await db.query<ChatSessionRow>(
      `${baseSelect(`EXISTS (
        SELECT 1 FROM lms_mentor_student_assignments msa
         WHERE msa.mentor_id = s.mentor_id
           AND msa.student_id = s.student_id
           AND msa.course_id = s.course_id
      )`)}
       JOIN users       other_u  ON other_u.id  = s.mentor_id::uuid
  LEFT JOIN users_info  other_ui ON other_ui.user_id = s.mentor_id::uuid
      WHERE s.student_id = $2
        AND s.conversation_type = 'mentor_student'
      ORDER BY is_active DESC, last_message_at DESC NULLS LAST, s.created_at DESC, s.id
      LIMIT $3 OFFSET $4`,
      [user_id, user_id, pageSize, offset]
    );
    return r.rows;
  }

  if (role === "teacher") {
    const r = await db.query<ChatSessionRow>(
      `${baseSelect("TRUE")}
       JOIN users other_u ON other_u.id = s.mentor_id
  LEFT JOIN users_info other_ui ON other_ui.user_id = other_u.id
      WHERE s.teacher_id = $2
        AND s.conversation_type = 'mentor_teacher'
        AND EXISTS (
          SELECT 1 FROM lms_course_teacher_assignments cta
           WHERE cta.course_id = s.course_id
             AND cta.teacher_id = $2
        )
        AND EXISTS (
          SELECT 1 FROM lms_mentor_student_assignments msa
           WHERE msa.mentor_id = s.mentor_id
             AND msa.course_id = s.course_id
        )
      ORDER BY last_message_at DESC NULLS LAST, s.created_at DESC, s.id
      LIMIT $3 OFFSET $4`,
      [user_id, user_id, pageSize, offset],
    );
    return r.rows;
  }

  if (role === "admin") {
    // Show all sessions; "other" placeholder = mentor name
    const r = await db.query<ChatSessionRow>(
      `SELECT
         s.id, s.mentor_id, s.student_id, s.teacher_id, s.course_id,
         s.conversation_type, s.created_at,
         lc.title AS course_title,
         COALESCE(mu.phone) AS other_name,
         mu.phone AS other_phone,
         0 AS unread_count,
         (SELECT m.content FROM lms_chat_messages m
           WHERE m.session_id = s.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
         (SELECT m.created_at::text FROM lms_chat_messages m
           WHERE m.session_id = s.id ORDER BY m.created_at DESC LIMIT 1) AS last_message_at,
         EXISTS (
           SELECT 1 FROM lms_chat_messages m
            WHERE m.session_id = s.id AND m.file_url IS NOT NULL
         ) AS has_attachment,
         CASE
           WHEN s.conversation_type = 'mentor_student' THEN EXISTS (
             SELECT 1 FROM lms_mentor_student_assignments msa
              WHERE msa.mentor_id = s.mentor_id
                AND msa.student_id = s.student_id
                AND msa.course_id = s.course_id
           )
           ELSE TRUE
         END AS is_active
       FROM lms_chat_sessions s
       JOIN lms_courses lc ON lc.id = s.course_id
       JOIN users mu ON mu.id = s.mentor_id::uuid
       ORDER BY is_active DESC, last_message_at DESC NULLS LAST
       LIMIT $1 OFFSET $2`,
      [pageSize, offset],
    );
    return r.rows;
  }

  return [];
}

export async function getOrCreateChatSession(
  mentorId: string,
  studentId: string,
  courseId: string
): Promise<string> {
  if (
    !isCanonicalUuid(mentorId) ||
    !isCanonicalUuid(studentId) ||
    !isCanonicalUuid(courseId)
  ) {
    throw new Error("Invalid chat participant id");
  }

  const caller = await assertMentorForStudent(studentId, courseId);
  if (caller.role !== "admin" && caller.user_id !== mentorId) {
    throw new Error("Forbidden: mentor identity mismatch");
  }

  const result = await db.query<{ id: string }>(
    `INSERT INTO lms_chat_sessions
       (mentor_id, student_id, teacher_id, course_id, conversation_type)
     SELECT msa.mentor_id, msa.student_id, NULL, msa.course_id, 'mentor_student'
       FROM lms_mentor_student_assignments msa
      WHERE msa.mentor_id = $1
        AND msa.student_id = $2
        AND msa.course_id = $3
     ON CONFLICT (mentor_id, student_id, course_id) DO UPDATE
       SET mentor_id = EXCLUDED.mentor_id
     RETURNING id`,
    [mentorId, studentId, courseId]
  );
  if (!result.rows[0]) {
    throw new Error("Forbidden: mentor assignment not found");
  }
  return result.rows[0].id;
}

export async function getMentorTeacherContacts(): Promise<
  MentorTeacherContact[]
> {
  const mentor = await requireMentor();
  const result = await db.query<MentorTeacherContact>(
    `SELECT
       lc.id AS course_id,
       lc.title AS course_title,
       lc.slug AS course_slug,
       cta.teacher_id,
       CASE
         WHEN cta.teacher_id IS NULL THEN NULL
         ELSE COALESCE(
           NULLIF(TRIM(COALESCE(ui.first_name, '') || ' ' || COALESCE(ui.last_name, '')), ''),
           u.phone
         )
       END AS teacher_name,
       u.phone AS teacher_phone,
       chat.id AS session_id
     FROM (
       SELECT DISTINCT course_id
         FROM lms_mentor_student_assignments
        WHERE mentor_id = $1
     ) mentor_courses
     JOIN lms_courses lc ON lc.id = mentor_courses.course_id
     LEFT JOIN lms_course_teacher_assignments cta ON cta.course_id = lc.id
     LEFT JOIN users u ON u.id = cta.teacher_id
     LEFT JOIN users_info ui ON ui.user_id = u.id
     LEFT JOIN lms_chat_sessions chat
       ON chat.mentor_id = $1
      AND chat.teacher_id = cta.teacher_id
      AND chat.course_id = lc.id
      AND chat.conversation_type = 'mentor_teacher'
     ORDER BY lc.title`,
    [mentor.user_id],
  );
  return result.rows;
}

export async function getOrCreateMentorTeacherChatSession(
  courseId: string,
): Promise<string> {
  const mentor = await requireMentor();
  if (!isCanonicalUuid(courseId)) {
    throw new Error("Invalid course id");
  }

  const result = await db.query<{ id: string }>(
    `INSERT INTO lms_chat_sessions
       (mentor_id, student_id, teacher_id, course_id, conversation_type)
     SELECT $1, NULL, cta.teacher_id, cta.course_id, 'mentor_teacher'
       FROM lms_course_teacher_assignments cta
      WHERE cta.course_id = $2
        AND EXISTS (
          SELECT 1
            FROM lms_mentor_student_assignments msa
           WHERE msa.mentor_id = $1
             AND msa.course_id = cta.course_id
        )
     ON CONFLICT (mentor_id, teacher_id, course_id)
       WHERE conversation_type = 'mentor_teacher'
     DO UPDATE SET teacher_id = EXCLUDED.teacher_id
     RETURNING id`,
    [mentor.user_id, courseId],
  );

  if (!result.rows[0]) {
    throw new Error(
      "Forbidden: no current teacher relationship for this course",
    );
  }
  return result.rows[0].id;
}
