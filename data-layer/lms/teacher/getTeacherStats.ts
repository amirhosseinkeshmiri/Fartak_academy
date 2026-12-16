"use server";

import { db } from "@/utils/db";
import { requireTeacher } from "@/utils/authGuard";

export type TeacherStats = {
  chapter_count: number;
  course_count: number;
  lesson_count: number;
  task_count: number;
  submission_count: number;
  pending_count: number;
  returned_count: number;
  graded_count: number;
  avg_score: number | null;
};

export async function getTeacherStats(): Promise<TeacherStats> {
  const { user_id } = await requireTeacher();

  const r = await db.query<TeacherStats>(
    `WITH my_chapters AS (
       SELECT chapter_id AS id
         FROM lms_teacher_chapter_assignments
        WHERE teacher_id = $1
     ),
     my_lessons AS (
       SELECT COUNT(*)::int AS cnt FROM lms_lessons WHERE chapter_id IN (SELECT id FROM my_chapters)
     ),
     my_tasks AS (
       SELECT id FROM lms_tasks WHERE chapter_id IN (SELECT id FROM my_chapters)
     ),
     my_subs AS (
       SELECT s.status, s.score
         FROM lms_task_submissions s
        WHERE s.task_id IN (SELECT id FROM my_tasks)
     )
     SELECT
       (SELECT COUNT(*)::int FROM my_chapters)                AS chapter_count,
       (SELECT COUNT(DISTINCT chapter.course_id)::int
          FROM lms_chapters chapter
         WHERE chapter.id IN (SELECT id FROM my_chapters))    AS course_count,
       (SELECT cnt FROM my_lessons)                           AS lesson_count,
       (SELECT COUNT(*)::int FROM my_tasks)                   AS task_count,
       (SELECT COUNT(*)::int FROM my_subs)                    AS submission_count,
       (SELECT COUNT(*)::int FROM my_subs WHERE status IN ('submitted','reviewing')) AS pending_count,
       (SELECT COUNT(*)::int FROM my_subs WHERE status = 'returned') AS returned_count,
       (SELECT COUNT(*)::int FROM my_subs WHERE status = 'graded') AS graded_count,
       (SELECT ROUND(AVG(score)::numeric,1) FROM my_subs WHERE score IS NOT NULL)  AS avg_score`,
    [user_id]
  );
  return r.rows[0];
}
