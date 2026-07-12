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
