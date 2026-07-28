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
  submission_id: string | null;
  task_id: string;
  course_id: string;
  task_title: string;
  chapter_title: string;
  course_title: string;
  status: string | null;
  score: number | null;
  max_score: number;
  submitted_at: string | null;
  graded_at: string | null;
  feedback: string | null;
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

export async function getMentorStudentProgress(
  mentorId: string,
  studentId: string,
  courseId: string,
): Promise<StudentCourseProgress[]> {
  const result = await db.query<StudentCourseProgress>(
    `SELECT
       e.course_id,
       course.title AS course_title,
       course.slug AS course_slug,
       e.enrolled_at::text,
       COUNT(DISTINCT lesson.id)::int AS total_lessons,
       COUNT(DISTINCT progress.lesson_id)::int AS completed_lessons,
       COUNT(DISTINCT task.id)::int AS total_tasks,
       COUNT(DISTINCT submission.task_id)
         FILTER (WHERE submission.status = 'graded')::int AS graded_tasks,
       ROUND(
         AVG(submission.score)
           FILTER (WHERE submission.score IS NOT NULL)::numeric,
         1
       ) AS avg_score
     FROM lms_mentor_student_assignments assignment
     JOIN lms_enrollments e
       ON e.course_id = assignment.course_id
      AND e.user_id = assignment.student_id
     JOIN lms_courses course ON course.id = e.course_id
     LEFT JOIN lms_chapters chapter ON chapter.course_id = course.id
     LEFT JOIN lms_lessons lesson ON lesson.chapter_id = chapter.id
     LEFT JOIN lms_progress progress
       ON progress.lesson_id = lesson.id
      AND progress.user_id = assignment.student_id
     LEFT JOIN lms_tasks task ON task.chapter_id = chapter.id
     LEFT JOIN lms_task_submissions submission
       ON submission.task_id = task.id
      AND submission.student_id = assignment.student_id
     WHERE assignment.mentor_id = $1
       AND assignment.student_id = $2
       AND assignment.course_id = $3
     GROUP BY e.course_id, course.title, course.slug, e.enrolled_at
     ORDER BY e.enrolled_at DESC`,
    [mentorId, studentId, courseId],
  );
  return result.rows;
}

export async function getMentorStudentTaskScores(
  mentorId: string,
  studentId: string,
  courseId: string,
): Promise<StudentTaskScore[]> {
  const result = await db.query<StudentTaskScore>(
    `SELECT
       submission.id AS submission_id,
       task.id AS task_id,
       course.id AS course_id,
       task.title AS task_title,
       task.max_score,
       chapter.title AS chapter_title,
       course.title AS course_title,
       submission.status,
       submission.score,
       submission.feedback,
       submission.submitted_at::text,
       submission.graded_at::text
     FROM lms_mentor_student_assignments assignment
     JOIN lms_enrollments enrollment
       ON enrollment.course_id = assignment.course_id
      AND enrollment.user_id = assignment.student_id
     JOIN lms_courses course ON course.id = assignment.course_id
     JOIN lms_chapters chapter ON chapter.course_id = course.id
     JOIN lms_tasks task ON task.chapter_id = chapter.id
     LEFT JOIN lms_task_submissions submission
       ON submission.task_id = task.id
      AND submission.student_id = assignment.student_id
     WHERE assignment.mentor_id = $1
       AND assignment.student_id = $2
       AND assignment.course_id = $3
     ORDER BY course.title, chapter.title, task.created_at`,
    [mentorId, studentId, courseId],
  );
  return result.rows;
}
