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
  input: GradeInput
): Promise<boolean> {
  const result = await db.query(
    `UPDATE lms_task_submissions
        SET status    = $2,
            score     = $3,
            feedback  = $4,
            graded_by = $5,
            graded_at = NOW()
      WHERE id = $1`,
    [
      submissionId,
      input.status,
      input.score ?? null,
      input.feedback?.trim() || null,
      input.gradedBy,
    ]
  );
  return result.rowCount === 1;
}
