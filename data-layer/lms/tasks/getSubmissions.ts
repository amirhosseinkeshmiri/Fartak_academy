"use server";

import { db } from "@/utils/db";

export type LmsSubmission = {
  id: string;
  task_id: string;
  student_id: string;
  student_name: string;
  student_phone: string;
  content: string | null;
  file_url: string | null;
  file_name: string | null;
  status: "submitted" | "reviewing" | "graded" | "returned";
  score: number | null;
  feedback: string | null;
  graded_by: string | null;
  submitted_at: string;
  graded_at: string | null;
};

// All submissions for a task — teacher/admin use
export async function getSubmissionsForTask(taskId: string): Promise<LmsSubmission[]> {
  const r = await db.query<LmsSubmission>(
    `SELECT
       s.id, s.task_id, s.student_id,
       COALESCE(ui.first_name || ' ' || ui.last_name, u.phone) AS student_name,
       u.phone AS student_phone,
       s.content, s.file_url, s.file_name,
       s.status, s.score, s.feedback, s.graded_by,
       s.submitted_at::text, s.graded_at::text
     FROM lms_task_submissions s
     JOIN users       u  ON u.id       = s.student_id::uuid
LEFT JOIN users_info  ui ON ui.user_id = s.student_id::uuid
    WHERE s.task_id = $1
    ORDER BY s.submitted_at ASC`,
    [taskId]
  );
  return r.rows;
}

export async function getSubmissionsForChapter(
  chapterId: string,
): Promise<LmsSubmission[]> {
  const result = await db.query<LmsSubmission>(
    `SELECT
       submission.id,
       submission.task_id,
       submission.student_id,
       COALESCE(
         NULLIF(TRIM(COALESCE(info.first_name, '') || ' ' || COALESCE(info.last_name, '')), ''),
         student.phone
       ) AS student_name,
       student.phone AS student_phone,
       submission.content,
       submission.file_url,
       submission.file_name,
       submission.status,
       submission.score,
       submission.feedback,
       submission.graded_by,
       submission.submitted_at::text,
       submission.graded_at::text
     FROM lms_tasks task
     JOIN lms_task_submissions submission ON submission.task_id = task.id
     JOIN lms_chapters chapter ON chapter.id = task.chapter_id
     JOIN lms_enrollments enrollment
       ON enrollment.course_id = chapter.course_id
      AND enrollment.user_id = submission.student_id
     JOIN users student ON student.id = submission.student_id::uuid
     LEFT JOIN users_info info ON info.user_id = student.id
     WHERE task.chapter_id = $1
     ORDER BY submission.submitted_at DESC, submission.id`,
    [chapterId],
  );
  return result.rows;
}

// Own submission for a student
export async function getStudentSubmission(
  taskId: string,
  studentId: string
): Promise<LmsSubmission | null> {
  const r = await db.query<LmsSubmission>(
    `SELECT
       s.id, s.task_id, s.student_id,
       COALESCE(ui.first_name || ' ' || ui.last_name, u.phone) AS student_name,
       u.phone AS student_phone,
       s.content, s.file_url, s.file_name,
       s.status, s.score, s.feedback, s.graded_by,
       s.submitted_at::text, s.graded_at::text
     FROM lms_task_submissions s
     JOIN users       u  ON u.id       = s.student_id::uuid
LEFT JOIN users_info  ui ON ui.user_id = s.student_id::uuid
    WHERE s.task_id = $1 AND s.student_id = $2`,
    [taskId, studentId]
  );
  return r.rows[0] ?? null;
}

export async function getSubmissionById(submissionId: string): Promise<LmsSubmission | null> {
  const r = await db.query<LmsSubmission>(
    `SELECT
       s.id, s.task_id, s.student_id,
       COALESCE(ui.first_name || ' ' || ui.last_name, u.phone) AS student_name,
       u.phone AS student_phone,
       s.content, s.file_url, s.file_name,
       s.status, s.score, s.feedback, s.graded_by,
       s.submitted_at::text, s.graded_at::text
     FROM lms_task_submissions s
     JOIN users       u  ON u.id       = s.student_id::uuid
LEFT JOIN users_info  ui ON ui.user_id = s.student_id::uuid
    WHERE s.id = $1`,
    [submissionId]
  );
  return r.rows[0] ?? null;
}
