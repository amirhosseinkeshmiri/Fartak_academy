"use server";

import { db } from "@/utils/db";

export type MentorSessionRow = {
  id: string;
  mentor_id: string;
  student_id: string;
  student_name: string;
  course_id: string | null;
  course_title: string | null;
  session_date: string;
  duration_min: number | null;
  topic: string | null;
  notes: string | null;
  created_at: string;
};

export async function getMentorSessions(
  mentorId: string,
  studentId?: string,
  courseId?: string,
): Promise<MentorSessionRow[]> {
  const params: string[] = [mentorId];
  const studentFilter = studentId ? (() => { params.push(studentId); return `AND ms.student_id = $${params.length}`; })() : "";
  const courseFilter = courseId ? (() => { params.push(courseId); return `AND ms.course_id = $${params.length}`; })() : "";

  const r = await db.query<MentorSessionRow>(
    `SELECT
       ms.id, ms.mentor_id, ms.student_id,
       COALESCE(ui.first_name || ' ' || ui.last_name, u.phone) AS student_name,
       ms.course_id, lc.title AS course_title,
       ms.session_date::text, ms.duration_min, ms.topic, ms.notes,
       ms.created_at::text
     FROM lms_mentor_sessions ms
     JOIN users       u  ON u.id  = ms.student_id::uuid
LEFT JOIN users_info  ui ON ui.user_id = ms.student_id::uuid
LEFT JOIN lms_courses lc ON lc.id = ms.course_id
    WHERE ms.mentor_id = $1 ${studentFilter} ${courseFilter}
      AND EXISTS (
        SELECT 1 FROM lms_mentor_student_assignments assignment
         WHERE assignment.mentor_id = ms.mentor_id
           AND assignment.student_id = ms.student_id
           AND assignment.course_id = ms.course_id
      )
    ORDER BY ms.session_date DESC, ms.created_at DESC`,
    params
  );
  return r.rows;
}

export async function logMentorSession(data: {
  mentorId: string;
  studentId: string;
  courseId?: string | null;
  sessionDate: string;
  durationMin?: number | null;
  topic?: string | null;
  notes?: string | null;
}): Promise<string> {
  const r = await db.query<{ id: string }>(
    `INSERT INTO lms_mentor_sessions (mentor_id, student_id, course_id, session_date, duration_min, topic, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id`,
    [
      data.mentorId, data.studentId,
      data.courseId ?? null,
      data.sessionDate,
      data.durationMin ?? null,
      data.topic?.trim() || null,
      data.notes?.trim() || null,
    ]
  );
  return r.rows[0].id;
}

export async function deleteMentorSession(sessionId: string, mentorId: string): Promise<boolean> {
  const result = await db.query(
    `DELETE FROM lms_mentor_sessions session
      WHERE session.id = $1
        AND session.mentor_id = $2
        AND EXISTS (
          SELECT 1 FROM lms_mentor_student_assignments assignment
           WHERE assignment.mentor_id = session.mentor_id
             AND assignment.student_id = session.student_id
             AND assignment.course_id = session.course_id
        )
      RETURNING session.id`,
    [sessionId, mentorId]
  );
  return result.rowCount === 1;
}
