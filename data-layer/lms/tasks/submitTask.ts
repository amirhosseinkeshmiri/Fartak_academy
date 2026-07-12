"use server";

import { db } from "@/utils/db";

// Upsert — student can resubmit (overwrites content/file, resets status to submitted)
export async function submitTask(
  taskId: string,
  studentId: string,
  content: string | null,
  fileUrl: string | null,
  fileName: string | null
): Promise<string> {
  if (!content && !fileUrl) throw new Error("ارسال باید متن یا فایل داشته باشد");

  const r = await db.query<{ id: string }>(
    `INSERT INTO lms_task_submissions
       (task_id, student_id, content, file_url, file_name, status, submitted_at)
     VALUES ($1, $2, $3, $4, $5, 'submitted', NOW())
     ON CONFLICT (task_id, student_id) DO UPDATE
       SET content      = EXCLUDED.content,
           file_url     = EXCLUDED.file_url,
           file_name    = EXCLUDED.file_name,
           status       = 'submitted',
           score        = NULL,
           feedback     = NULL,
           graded_by    = NULL,
           graded_at    = NULL,
           submitted_at = NOW()
     RETURNING id`,
    [taskId, studentId, content ?? null, fileUrl ?? null, fileName ?? null]
  );
  return r.rows[0].id;
}
