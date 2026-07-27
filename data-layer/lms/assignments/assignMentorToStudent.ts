"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { isCanonicalUuid } from "@/lib/lmsCommunication";
import type { AdminMutationCode } from "@/lib/adminMutation";

export type AssignMentorResult = {
  success: boolean;
  message: string;
  code?: AdminMutationCode;
  assignment_id?: string;
  error?: string;
  status: number;
};

export async function assignMentorToStudent(
  mentorId: string,
  studentId: string,
  courseId: string
): Promise<AssignMentorResult> {
  const session = await requireAdmin();

  if (
    !isCanonicalUuid(mentorId) ||
    !isCanonicalUuid(studentId) ||
    !isCanonicalUuid(courseId)
  ) {
    return {
      success: false,
      message: "منتور، دانشجو یا دوره انتخاب‌شده معتبر نیست.",
      code: "VALIDATION_ERROR",
      error: "منتور، دانشجو یا دوره انتخاب‌شده معتبر نیست.",
      status: 400,
    };
  }

  const client = await db.connect();
  try {
    await client.query("BEGIN");

    // Keep enrollment validation, role promotion, and assignment in one unit so
    // a failed assignment never leaves the selected account promoted.
    const enrollCheck = await client.query(
      `SELECT 1 FROM lms_enrollments
        WHERE user_id = $1 AND course_id = $2
        LIMIT 1
        FOR KEY SHARE`,
      [studentId, courseId],
    );
    if (enrollCheck.rowCount === 0) {
      await client.query("ROLLBACK");
      return {
        success: false,
        message: "دانشجوی انتخاب‌شده برای این دوره دسترسی آموزشی ندارد.",
        code: "NOT_FOUND",
        error: "دانشجوی انتخاب‌شده برای این دوره دسترسی آموزشی ندارد.",
        status: 400,
      };
    }

    const mentorCheck = await client.query<{ role: string }>(
      `SELECT role FROM users WHERE id = $1 FOR UPDATE`,
      [mentorId],
    );
    const mentorRole = mentorCheck.rows[0]?.role;
    if (!mentorRole) {
      await client.query("ROLLBACK");
      return {
        success: false,
        message: "کاربر انتخاب‌شده برای منتور یافت نشد.",
        code: "NOT_FOUND",
        error: "کاربر انتخاب‌شده برای منتور یافت نشد.",
        status: 400,
      };
    }
    if (mentorRole !== "mentor" && mentorRole !== "admin") {
      await client.query(`UPDATE users SET role = 'mentor' WHERE id = $1`, [
        mentorId,
      ]);
    }

    const result = await client.query<{ id: string }>(
      `INSERT INTO lms_mentor_student_assignments
             (mentor_id, student_id, course_id, assigned_by)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (student_id, course_id)
         DO UPDATE SET mentor_id   = EXCLUDED.mentor_id,
                       assigned_by = EXCLUDED.assigned_by,
                       assigned_at = NOW()
       RETURNING id`,
      [mentorId, studentId, courseId, session.user_id],
    );

    await client.query("COMMIT");
    return {
      success: true,
      message: "منتور دانشجو با موفقیت ثبت شد.",
      assignment_id: result.rows[0].id,
      status: 200,
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error(
      "mentor_assignment_failed",
      error instanceof Error ? error.message : "unknown error",
    );
    return {
      success: false,
      message: "تخصیص منتور انجام نشد. لطفاً دوباره تلاش کنید.",
      code: "DATABASE_ERROR",
      error: "تخصیص منتور انجام نشد. لطفاً دوباره تلاش کنید.",
      status: 500,
    };
  } finally {
    client.release();
  }
}
