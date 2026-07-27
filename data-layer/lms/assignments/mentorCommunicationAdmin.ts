"use server";

import { requireAdmin } from "@/utils/authGuard";
import { db } from "@/utils/db";
import { isCanonicalUuid } from "@/lib/lmsCommunication";

export type MentorCandidate = {
  id: string;
  name: string;
  phone: string;
};

export type MentorStudentAssignmentRow = {
  student_id: string;
  student_name: string;
  student_phone: string;
  assignment_id: string | null;
  mentor_id: string | null;
  mentor_name: string | null;
  mentor_phone: string | null;
  active_session_id: string | null;
  latest_historical_session_id: string | null;
  historical_session_count: number;
};

export async function adminSearchMentors(
  search: string,
): Promise<MentorCandidate[]> {
  await requireAdmin();
  const normalized = search.trim().slice(0, 80);
  const searchParam = normalized ? `%${normalized}%` : null;
  const result = await db.query<MentorCandidate>(
    `SELECT
       users.id,
       COALESCE(
         NULLIF(TRIM(COALESCE(info.first_name, '') || ' ' || COALESCE(info.last_name, '')), ''),
         users.phone
       ) AS name,
       users.phone
     FROM users
     LEFT JOIN users_info info ON info.user_id = users.id
     WHERE users.role = 'mentor'
       AND (
         $1::text IS NULL
         OR users.phone ILIKE $1
         OR info.first_name ILIKE $1
         OR info.last_name ILIKE $1
         OR info.email ILIKE $1
       )
     ORDER BY info.first_name ASC NULLS LAST, users.phone
     LIMIT 25`,
    [searchParam],
  );
  return result.rows;
}

export async function adminGetMentorStudentAssignments(
  courseId: string,
  page = 1,
): Promise<MentorStudentAssignmentRow[]> {
  await requireAdmin();
  if (!isCanonicalUuid(courseId)) return [];
  const safePage = Math.max(1, Math.trunc(page));
  const result = await db.query<MentorStudentAssignmentRow>(
    `SELECT
       enrollment.user_id AS student_id,
       COALESCE(
         NULLIF(TRIM(COALESCE(student_info.first_name, '') || ' ' || COALESCE(student_info.last_name, '')), ''),
         student.phone
       ) AS student_name,
       student.phone AS student_phone,
       assignment.id AS assignment_id,
       assignment.mentor_id,
       CASE WHEN mentor.id IS NULL THEN NULL ELSE
         COALESCE(
           NULLIF(TRIM(COALESCE(mentor_info.first_name, '') || ' ' || COALESCE(mentor_info.last_name, '')), ''),
           mentor.phone
         )
       END AS mentor_name,
       mentor.phone AS mentor_phone,
       active_session.id AS active_session_id,
       (
         SELECT history.id
           FROM lms_chat_sessions history
          WHERE history.student_id = enrollment.user_id
            AND history.course_id = enrollment.course_id
            AND history.conversation_type = 'mentor_student'
            AND (
              assignment.mentor_id IS NULL
              OR history.mentor_id <> assignment.mentor_id
            )
          ORDER BY history.created_at DESC, history.id
          LIMIT 1
       ) AS latest_historical_session_id,
       (
         SELECT COUNT(*)::int
           FROM lms_chat_sessions history
          WHERE history.student_id = enrollment.user_id
            AND history.course_id = enrollment.course_id
            AND history.conversation_type = 'mentor_student'
            AND (
              assignment.mentor_id IS NULL
              OR history.mentor_id <> assignment.mentor_id
            )
       ) AS historical_session_count
     FROM lms_enrollments enrollment
     JOIN users student ON student.id = enrollment.user_id::uuid
     LEFT JOIN users_info student_info ON student_info.user_id = student.id
     LEFT JOIN lms_mentor_student_assignments assignment
       ON assignment.student_id = enrollment.user_id
      AND assignment.course_id = enrollment.course_id
     LEFT JOIN users mentor ON mentor.id = assignment.mentor_id::uuid
     LEFT JOIN users_info mentor_info ON mentor_info.user_id = mentor.id
     LEFT JOIN lms_chat_sessions active_session
       ON active_session.mentor_id = assignment.mentor_id
      AND active_session.student_id = assignment.student_id
      AND active_session.course_id = assignment.course_id
      AND active_session.conversation_type = 'mentor_student'
     WHERE enrollment.course_id = $1
     ORDER BY student_name, enrollment.user_id
     LIMIT 21 OFFSET $2`,
    [courseId, (safePage - 1) * 20],
  );
  return result.rows;
}
