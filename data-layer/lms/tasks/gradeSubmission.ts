"use server";

import { db } from "@/utils/db";

export type GradeInput = {
  status: "reviewing" | "graded" | "returned";
  score?: number | null;
  feedback?: string | null;
  gradedBy: string;
};

export async function gradeSubmission(
  submissionId: string,
  input: GradeInput,
  authorization: { role: "admin" | "teacher"; teacherId: string },
): Promise<boolean> {
  const result = await db.query(
    `UPDATE lms_task_submissions
        SET status    = $2,
            score     = $3,
            feedback  = $4,
            graded_by = $5,
            graded_at = NOW()
      WHERE id = $1
        AND (
          $6 = 'admin'
          OR EXISTS (
            SELECT 1
              FROM lms_tasks task
              JOIN lms_teacher_chapter_assignments assignment
                ON assignment.chapter_id = task.chapter_id
             WHERE task.id = lms_task_submissions.task_id
               AND assignment.teacher_id = $7
          )
        )
        AND EXISTS (
          SELECT 1
            FROM lms_tasks task
            JOIN lms_chapters chapter ON chapter.id = task.chapter_id
            JOIN lms_enrollments enrollment
              ON enrollment.course_id = chapter.course_id
             AND enrollment.user_id = lms_task_submissions.student_id
           WHERE task.id = lms_task_submissions.task_id
        )`,
    [
      submissionId,
      input.status,
      input.score ?? null,
      input.feedback?.trim() || null,
      input.gradedBy,
      authorization.role,
      authorization.teacherId,
    ]
  );
  return result.rowCount === 1;
}
