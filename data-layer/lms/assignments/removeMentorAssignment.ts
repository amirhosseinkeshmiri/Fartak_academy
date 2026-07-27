"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { isCanonicalUuid } from "@/lib/lmsCommunication";

export type RemoveAssignmentResult = {
  success: boolean;
  message: string;
  code?: "VALIDATION_ERROR" | "NOT_FOUND" | "DATABASE_ERROR";
  error?: string;
  status: number;
};

export async function removeMentorAssignment(
  assignmentId: string,
  studentId: string,
  courseId: string,
): Promise<RemoveAssignmentResult> {
  await requireAdmin();
  if (
    !isCanonicalUuid(assignmentId) ||
    !isCanonicalUuid(studentId) ||
    !isCanonicalUuid(courseId)
  ) {
    return {
      success: false,
      message: "شناسه تخصیص منتور معتبر نیست.",
      code: "VALIDATION_ERROR",
      error: "شناسه تخصیص منتور معتبر نیست.",
      status: 400,
    };
  }

  try {
    const result = await db.query(
      `DELETE FROM lms_mentor_student_assignments
        WHERE id = $1 AND student_id = $2 AND course_id = $3
        RETURNING id`,
      [assignmentId, studentId, courseId]
    );

    if (result.rowCount === 0) {
      return {
        success: false,
        message: "تخصیص منتور یافت نشد.",
        code: "NOT_FOUND",
        error: "تخصیص منتور یافت نشد.",
        status: 404,
      };
    }

    return {
      success: true,
      message: "تخصیص منتور حذف شد.",
      status: 200,
    };
  } catch (error) {
    console.error(
      "mentor_assignment_removal_failed",
      error instanceof Error ? error.message : "unknown error",
    );
    return {
      success: false,
      message: "حذف تخصیص منتور انجام نشد.",
      code: "DATABASE_ERROR",
      error: "حذف تخصیص منتور انجام نشد.",
      status: 500,
    };
  }
}
