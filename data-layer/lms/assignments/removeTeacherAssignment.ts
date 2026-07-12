"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";

export type RemoveAssignmentResult = {
  error?: string;
  status: number;
};

export async function removeTeacherAssignment(
  assignmentId: string
): Promise<RemoveAssignmentResult> {
  await requireAdmin();

  try {
    const result = await db.query(
      `DELETE FROM lms_teacher_chapter_assignments WHERE id = $1`,
      [assignmentId]
    );

    if (result.rowCount === 0) {
      return { error: "Assignment not found", status: 404 };
    }

    return { status: 200 };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unknown error",
      status: 500,
    };
  }
}
