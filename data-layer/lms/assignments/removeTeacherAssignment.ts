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

export async function removeTeacherAssignment(
  assignmentId: string
): Promise<RemoveAssignmentResult> {
  await requireAdmin();
  if (!isCanonicalUuid(assignmentId)) {
    return {
      success: false,
      message: "شناسه تخصیص استاد معتبر نیست.",
      code: "VALIDATION_ERROR",
      error: "شناسه تخصیص استاد معتبر نیست.",
      status: 400,
    };
  }

  try {
    const result = await db.query(
      `DELETE FROM lms_teacher_chapter_assignments WHERE id = $1`,
      [assignmentId]
    );

    if (result.rowCount === 0) {
      return {
        success: false,
        message: "تخصیص استاد یافت نشد.",
        code: "NOT_FOUND",
        error: "تخصیص استاد یافت نشد.",
        status: 404,
      };
    }

    return {
      success: true,
      message: "تخصیص استاد حذف شد.",
      status: 200,
    };
  } catch (error) {
    console.error(
      "teacher_assignment_removal_failed",
      error instanceof Error ? error.message : "unknown error",
    );
    return {
      success: false,
      message: "حذف تخصیص استاد انجام نشد.",
      code: "DATABASE_ERROR",
      error: "حذف تخصیص استاد انجام نشد.",
      status: 500,
    };
  }
}
