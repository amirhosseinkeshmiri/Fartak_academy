"use server";

import { db } from "@/utils/db";

export type LmsTaskFile = {
  id: string;
  task_id: string;
  original_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  created_at: string;
};

export async function getTaskFiles(taskId: string): Promise<LmsTaskFile[]> {
  const result = await db.query<LmsTaskFile>(
    `SELECT id, task_id, original_name, mime_type,
            size_bytes::float8 AS size_bytes, created_at::text
       FROM lms_task_files
      WHERE task_id = $1
      ORDER BY created_at ASC, id ASC`,
    [taskId],
  );
  return result.rows;
}
