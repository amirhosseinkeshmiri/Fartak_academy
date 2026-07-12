"use server";

import { db } from "@/utils/db";

export type LmsProfileUser = {
  user_id: string;
  phone: string;
  role: string;
  first_name: string | null;
  last_name: string | null;
  first_name_en: string | null;
  last_name_en: string | null;
  national_code: string | null;
  company_name: string | null;
  age: number | null;
};

export type LmsStudentStats = {
  enrolled_count: number;
  total_lessons: number;
  completed_lessons: number;
  total_tasks: number;
  graded_tasks: number;
  avg_score: number | null;
  mentor_name: string | null;
  mentor_phone: string | null;
};

export type LmsTeacherStats = {
  chapter_count: number;
  lesson_count: number;
  task_count: number;
  graded_count: number;
  pending_count: number;
  avg_given_score: number | null;
};

export type LmsMentorStats = {
  student_count: number;
  session_count: number;
  note_count: number;
  sessions_this_month: number;
};

export type LmsProfile = {
  user: LmsProfileUser;
  studentStats: LmsStudentStats | null;
  teacherStats: LmsTeacherStats | null;
  mentorStats: LmsMentorStats | null;
};

export async function getLmsProfile(userId: string): Promise<LmsProfile | null> {
  const userRow = await db.query<LmsProfileUser>(
    `SELECT u.id AS user_id, u.phone, u.role,
            ui.first_name, ui.last_name, ui.first_name_en, ui.last_name_en,
            ui.national_code, ui.company_name, ui.age
       FROM users u
  LEFT JOIN users_info ui ON ui.user_id = u.id
      WHERE u.id = $1`,
    [userId]
  );
  const user = userRow.rows[0];
  if (!user) return null;

  let studentStats: LmsStudentStats | null = null;
  let teacherStats: LmsTeacherStats | null = null;
  let mentorStats: LmsMentorStats | null   = null;

  if (user.role === "user" || user.role === "admin") {
    const r = await db.query<LmsStudentStats>(
      `SELECT
         COUNT(DISTINCT e.course_id)::int                                    AS enrolled_count,
         COUNT(DISTINCT l.id)::int                                            AS total_lessons,
         COUNT(DISTINCT p.lesson_id)::int                                     AS completed_lessons,
         COUNT(DISTINCT t.id)::int                                            AS total_tasks,
         COUNT(DISTINCT sub.task_id) FILTER (WHERE sub.status='graded')::int AS graded_tasks,
         ROUND(AVG(sub.score) FILTER (WHERE sub.score IS NOT NULL)::numeric,1) AS avg_score,
         (SELECT COALESCE(mu.first_name||' '||mu.last_name, u2.phone)
            FROM lms_mentor_student_assignments msa
            JOIN users u2 ON u2.id = msa.mentor_id::uuid
       LEFT JOIN users_info mu ON mu.user_id = msa.mentor_id::uuid
           WHERE msa.student_id = $1 LIMIT 1) AS mentor_name,
         (SELECT u2.phone FROM lms_mentor_student_assignments msa
            JOIN users u2 ON u2.id = msa.mentor_id::uuid
           WHERE msa.student_id = $1 LIMIT 1) AS mentor_phone
       FROM lms_enrollments e
  LEFT JOIN lms_courses lc ON lc.id = e.course_id
  LEFT JOIN lms_chapters ch ON ch.course_id = lc.id
  LEFT JOIN lms_lessons l ON l.chapter_id = ch.id
  LEFT JOIN lms_progress p ON p.lesson_id = l.id AND p.user_id = $1
  LEFT JOIN lms_tasks t ON t.chapter_id = ch.id
  LEFT JOIN lms_task_submissions sub ON sub.task_id = t.id AND sub.student_id = $1
      WHERE e.user_id = $1`,
      [userId]
    );
    studentStats = r.rows[0] ?? null;
  }

  if (user.role === "teacher" || user.role === "admin") {
    const r = await db.query<LmsTeacherStats>(
      `WITH my_ch AS (SELECT chapter_id AS id FROM lms_teacher_chapter_assignments WHERE teacher_id = $1),
            my_tasks AS (SELECT id FROM lms_tasks WHERE chapter_id IN (SELECT id FROM my_ch)),
            my_subs  AS (SELECT status, score FROM lms_task_submissions WHERE task_id IN (SELECT id FROM my_tasks))
       SELECT
         (SELECT COUNT(*)::int FROM my_ch)                             AS chapter_count,
         (SELECT COUNT(*)::int FROM lms_lessons WHERE chapter_id IN (SELECT id FROM my_ch)) AS lesson_count,
         (SELECT COUNT(*)::int FROM my_tasks)                          AS task_count,
         (SELECT COUNT(*)::int FROM my_subs WHERE status='graded')     AS graded_count,
         (SELECT COUNT(*)::int FROM my_subs WHERE status IN ('submitted','reviewing')) AS pending_count,
         (SELECT ROUND(AVG(score)::numeric,1) FROM my_subs WHERE score IS NOT NULL) AS avg_given_score`,
      [userId]
    );
    teacherStats = r.rows[0] ?? null;
  }

  if (user.role === "mentor" || user.role === "admin") {
    const now = new Date();
    const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
    const r = await db.query<LmsMentorStats>(
      `SELECT
         (SELECT COUNT(DISTINCT student_id)::int FROM lms_mentor_student_assignments WHERE mentor_id = $1) AS student_count,
         (SELECT COUNT(*)::int FROM lms_mentor_sessions WHERE mentor_id = $1)                              AS session_count,
         (SELECT COUNT(*)::int FROM lms_mentor_notes   WHERE mentor_id = $1)                              AS note_count,
         (SELECT COUNT(*)::int FROM lms_mentor_sessions WHERE mentor_id = $1 AND session_date >= $2)      AS sessions_this_month`,
      [userId, monthStart]
    );
    mentorStats = r.rows[0] ?? null;
  }

  return { user, studentStats, teacherStats, mentorStats };
}
