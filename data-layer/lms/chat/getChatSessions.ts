"use server";

import { db } from "@/utils/db";
import { requireAuth } from "@/utils/authGuard";

export type ChatSessionRow = {
  id: string;
  mentor_id: string;
  student_id: string;
  course_id: string;
  created_at: string;
  course_title: string;
  other_name: string;
  other_phone: string;
  unread_count: number;
  last_message: string | null;
  last_message_at: string | null;
};

const BASE_SELECT = `
  SELECT
    s.id, s.mentor_id, s.student_id, s.course_id, s.created_at,
    lc.title AS course_title,
    COALESCE(other_ui.first_name || ' ' || other_ui.last_name, other_u.phone) AS other_name,
    other_u.phone AS other_phone,
    (SELECT COUNT(*)::int FROM lms_chat_messages m
      WHERE m.session_id = s.id AND m.is_read = false AND m.sender_id != $1) AS unread_count,
    (SELECT m.content FROM lms_chat_messages m
      WHERE m.session_id = s.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
    (SELECT m.created_at::text FROM lms_chat_messages m
      WHERE m.session_id = s.id ORDER BY m.created_at DESC LIMIT 1) AS last_message_at
  FROM lms_chat_sessions s
  JOIN lms_courses lc ON lc.id = s.course_id
`;

export async function getChatSessions(): Promise<ChatSessionRow[]> {
  const { user_id, role } = await requireAuth();

  if (role === "mentor") {
    // "other" is the student
    const r = await db.query<ChatSessionRow>(
      `${BASE_SELECT}
       JOIN users       other_u  ON other_u.id  = s.student_id::uuid
  LEFT JOIN users_info  other_ui ON other_ui.user_id = s.student_id::uuid
      WHERE s.mentor_id = $2
      ORDER BY last_message_at DESC NULLS LAST`,
      [user_id, user_id]
    );
    return r.rows;
  }

  if (role === "user") {
    // "other" is the mentor
    const r = await db.query<ChatSessionRow>(
      `${BASE_SELECT}
       JOIN users       other_u  ON other_u.id  = s.mentor_id::uuid
  LEFT JOIN users_info  other_ui ON other_ui.user_id = s.mentor_id::uuid
      WHERE s.student_id = $2
      ORDER BY last_message_at DESC NULLS LAST`,
      [user_id, user_id]
    );
    return r.rows;
  }

  if (role === "admin") {
    // Show all sessions; "other" placeholder = mentor name
    const r = await db.query<ChatSessionRow>(
      `SELECT
         s.id, s.mentor_id, s.student_id, s.course_id, s.created_at,
         lc.title AS course_title,
         COALESCE(mu.phone) AS other_name,
         mu.phone AS other_phone,
         0 AS unread_count,
         (SELECT m.content FROM lms_chat_messages m
           WHERE m.session_id = s.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
         (SELECT m.created_at::text FROM lms_chat_messages m
           WHERE m.session_id = s.id ORDER BY m.created_at DESC LIMIT 1) AS last_message_at
       FROM lms_chat_sessions s
       JOIN lms_courses lc ON lc.id = s.course_id
       JOIN users mu ON mu.id = s.mentor_id::uuid
       ORDER BY last_message_at DESC NULLS LAST`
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
  const result = await db.query<{ id: string }>(
    `INSERT INTO lms_chat_sessions (mentor_id, student_id, course_id)
     VALUES ($1, $2, $3)
     ON CONFLICT (mentor_id, student_id, course_id) DO UPDATE
       SET mentor_id = EXCLUDED.mentor_id
     RETURNING id`,
    [mentorId, studentId, courseId]
  );
  return result.rows[0].id;
}
