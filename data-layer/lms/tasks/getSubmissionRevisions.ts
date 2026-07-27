"use server";

import { db } from "@/utils/db";

export type LmsSubmissionRevision = {
  id: string;
  submission_id: string;
  revision_number: number;
  content: string | null;
  original_name: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  submitted_at: string;
  is_late: boolean;
};

export async function getSubmissionRevisions(
  submissionId: string,
): Promise<LmsSubmissionRevision[]> {
  const result = await db.query<LmsSubmissionRevision>(
    `SELECT
       revision.id,
       revision.submission_id,
       revision.revision_number,
       revision.content,
       revision.original_name,
       revision.mime_type,
       revision.size_bytes::float8 AS size_bytes,
       revision.submitted_at::text,
       (task.due_date IS NOT NULL AND revision.submitted_at > task.due_date)
         AS is_late
     FROM lms_task_submission_revisions revision
     JOIN lms_task_submissions submission
       ON submission.id = revision.submission_id
     JOIN lms_tasks task ON task.id = submission.task_id
     WHERE revision.submission_id = $1
     ORDER BY revision.revision_number DESC`,
    [submissionId],
  );
  return result.rows;
}
