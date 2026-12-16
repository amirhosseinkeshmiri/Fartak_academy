"use server";

import { db } from "@/utils/db";
import {
  cleanupPrivateLmsFile,
  finalizeStagedPrivateLmsFile,
  type StagedPrivateLmsFile,
  type ValidatedLmsFile,
} from "@/utils/lmsPrivateStorage";

export type SubmitTaskRevisionInput = {
  taskId: string;
  studentId: string;
  content: string | null;
  file: ValidatedLmsFile | null;
  staged: StagedPrivateLmsFile | null;
};

export type SubmitTaskRevisionResult = {
  submissionId: string;
  revisionId: string;
  revisionNumber: number;
};

export async function submitTaskRevision({
  taskId,
  studentId,
  content,
  file,
  staged,
}: SubmitTaskRevisionInput): Promise<SubmitTaskRevisionResult> {
  if (!content && !staged) {
    throw new Error("SUBMISSION_CONTENT_REQUIRED");
  }

  const client = await db.connect();
  let finalized = false;
  try {
    await client.query("BEGIN");

    // The unique current row serializes first-submit races. The following
    // FOR UPDATE serializes all later revisions for deterministic numbering.
    await client.query(
      `INSERT INTO lms_task_submissions
         (task_id, student_id, content, file_url, file_name, status, submitted_at)
       VALUES ($1, $2, $3, $4, $5, 'submitted', NOW())
       ON CONFLICT (task_id, student_id) DO NOTHING`,
      [
        taskId,
        studentId,
        content,
        staged ? "pending-private-file" : null,
        file?.originalName ?? null,
      ],
    );

    const currentResult = await client.query<{ id: string }>(
      `SELECT id
         FROM lms_task_submissions
        WHERE task_id = $1 AND student_id = $2
        FOR UPDATE`,
      [taskId, studentId],
    );
    const submissionId = currentResult.rows[0]?.id;
    if (!submissionId) throw new Error("SUBMISSION_CURRENT_ROW_MISSING");

    const revisionNumberResult = await client.query<{ next_revision: number }>(
      `SELECT COALESCE(MAX(revision_number), 0)::int + 1 AS next_revision
         FROM lms_task_submission_revisions
        WHERE submission_id = $1`,
      [submissionId],
    );
    const revisionNumber =
      revisionNumberResult.rows[0]?.next_revision ?? 1;

    const revisionResult = await client.query<{ id: string }>(
      `INSERT INTO lms_task_submission_revisions (
         submission_id, revision_number, content, storage_key, original_name,
         mime_type, size_bytes, submitted_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id`,
      [
        submissionId,
        revisionNumber,
        content,
        staged?.storageKey ?? null,
        file?.originalName ?? null,
        file?.mimeType ?? null,
        file?.sizeBytes ?? null,
        studentId,
      ],
    );
    const revisionId = revisionResult.rows[0]?.id;
    if (!revisionId) throw new Error("SUBMISSION_REVISION_INSERT_FAILED");

    const fileUrl = staged
      ? `/api/lms/submission-revisions/${revisionId}/file`
      : null;
    const updated = await client.query(
      `UPDATE lms_task_submissions
          SET content = $2,
              file_url = $3,
              file_name = $4,
              status = 'submitted',
              score = NULL,
              feedback = NULL,
              graded_by = NULL,
              graded_at = NULL,
              submitted_at = NOW()
        WHERE id = $1`,
      [submissionId, content, fileUrl, file?.originalName ?? null],
    );
    if (updated.rowCount !== 1) {
      throw new Error("SUBMISSION_CURRENT_UPDATE_FAILED");
    }

    if (staged) {
      await finalizeStagedPrivateLmsFile(staged);
      finalized = true;
    }
    await client.query("COMMIT");
    return { submissionId, revisionId, revisionNumber };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    await cleanupPrivateLmsFile(
      finalized ? staged?.finalPath ?? null : staged?.tempPath ?? null,
    );
    throw error;
  } finally {
    client.release();
  }
}
