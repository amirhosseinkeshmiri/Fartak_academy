"use server";

import { db } from "@/utils/db";

export type StudentCourseProgress = {
  course_id: string;
  course_title: string;
  course_slug: string;
  enrolled_at: string;
  total_lessons: number;
  completed_lessons: number;
  total_tasks: number;
  graded_tasks: number;
  avg_score: number | null;
};

export async function getStudentProgress(studentId: string): Promise<StudentCourseProgress[]> {
  const r = await db.query<StudentCourseProgress>(
    `SELECT
       e.course_id,
       c.title  AS course_title,
       c.slug   AS course_slug,
       e.enrolled_at::text,
       COUNT(DISTINCT l.id)::int                                      AS total_lessons,
       COUNT(DISTINCT p.lesson_id)::int                               AS completed_lessons,
       COUNT(DISTINCT t.id)::int                                      AS total_tasks,
       COUNT(DISTINCT sub.task_id) FILTER (WHERE sub.status='graded')::int AS graded_tasks,
       ROUND(AVG(sub.score) FILTER (WHERE sub.score IS NOT NULL)::numeric, 1) AS avg_score
     FROM lms_enrollments e
     JOIN lms_courses   c   ON c.id  = e.course_id
LEFT JOIN lms_chapters  ch  ON ch.course_id = c.id
LEFT JOIN lms_lessons   l   ON l.chapter_id = ch.id
LEFT JOIN lms_progress  p   ON p.lesson_id  = l.id  AND p.user_id    = $1
LEFT JOIN lms_tasks     t   ON t.chapter_id = ch.id
LEFT JOIN lms_task_submissions sub
                           ON sub.task_id   = t.id  AND sub.student_id = $1
    WHERE e.user_id = $1
    GROUP BY e.course_id, c.title, c.slug, e.enrolled_at
    ORDER BY e.enrolled_at DESC`,
    [studentId]
  );
  return r.rows;
}

export type StudentTaskScore = {
  task_id: string;
  task_title: string;
  chapter_title: string;
  course_title: string;
  status: string | null;
  score: number | null;
  max_score: number;
  submitted_at: string | null;
  graded_at: string | null;
};

export async function getStudentTaskScores(studentId: string): Promise<StudentTaskScore[]> {
  const r = await db.query<StudentTaskScore>(
    `SELECT
       t.id   AS task_id,
       t.title AS task_title,
       t.max_score,
       ch.title AS chapter_title,
       lc.title AS course_title,
       sub.status, sub.score,
       sub.submitted_at::text, sub.graded_at::text
     FROM lms_enrollments e
     JOIN lms_courses    lc  ON lc.id  = e.course_id
     JOIN lms_chapters   ch  ON ch.course_id = lc.id
     JOIN lms_tasks       t  ON t.chapter_id = ch.id
LEFT JOIN lms_task_submissions sub
                           ON sub.task_id   = t.id AND sub.student_id = $1
    WHERE e.user_id = $1
    ORDER BY lc.title, ch.title, t.created_at`,
    [studentId]
  );
  return r.rows;
}
