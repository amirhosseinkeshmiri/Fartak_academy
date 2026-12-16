"use server";

import { requireAuth } from "@/utils/authGuard";
import { db } from "@/utils/db";

export type StudentAssignmentOverviewRow = {
  task_id: string;
  task_title: string;
  due_date: string | null;
  max_score: number;
  chapter_id: string;
  chapter_title: string;
  course_slug: string;
  course_title: string;
  submission_id: string | null;
  status: string | null;
  score: number | null;
  submitted_at: string | null;
  latest_revision_number: number | null;
  is_late: boolean;
};

export async function getStudentAssignments(
  page: number,
  pageSize = 20,
): Promise<StudentAssignmentOverviewRow[]> {
  const session = await requireAuth();
  if (session.role !== "user") return [];
  const safePage = Math.max(1, Math.trunc(page));
  const safePageSize = Math.min(50, Math.max(1, Math.trunc(pageSize)));
  const result = await db.query<StudentAssignmentOverviewRow>(
    `SELECT
       task.id AS task_id,
       task.title AS task_title,
       task.due_date::text,
       task.max_score,
       chapter.id AS chapter_id,
       chapter.title AS chapter_title,
       course.slug AS course_slug,
       course.title AS course_title,
       submission.id AS submission_id,
       submission.status,
       submission.score,
       submission.submitted_at::text,
       latest.revision_number AS latest_revision_number,
       (
         task.due_date IS NOT NULL
         AND COALESCE(submission.submitted_at, NOW()) > task.due_date
       ) AS is_late
     FROM lms_enrollments enrollment
     JOIN lms_courses course ON course.id = enrollment.course_id
     JOIN lms_chapters chapter ON chapter.course_id = course.id
     JOIN lms_tasks task ON task.chapter_id = chapter.id
     LEFT JOIN lms_task_submissions submission
       ON submission.task_id = task.id
      AND submission.student_id = enrollment.user_id
     LEFT JOIN LATERAL (
       SELECT revision.revision_number
         FROM lms_task_submission_revisions revision
        WHERE revision.submission_id = submission.id
        ORDER BY revision.revision_number DESC
        LIMIT 1
     ) latest ON TRUE
    WHERE enrollment.user_id = $1
    ORDER BY
      CASE
        WHEN submission.status = 'returned' THEN 0
        WHEN submission.id IS NULL THEN 1
        WHEN submission.status IN ('submitted', 'reviewing') THEN 2
        WHEN submission.status = 'graded' THEN 3
        ELSE 4
      END,
      task.due_date ASC NULLS LAST,
      task.id
    LIMIT $2 OFFSET $3`,
    [session.user_id, safePageSize, (safePage - 1) * safePageSize],
  );
  return result.rows;
}
