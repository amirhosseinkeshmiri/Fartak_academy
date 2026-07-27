"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { isCanonicalUuid } from "@/lib/lmsCommunication";
import type { AdminMutationCode } from "@/lib/adminMutation";

export type AssignTeacherResult = {
  success: boolean;
  message: string;
  code?: AdminMutationCode;
  assignment_id?: string;
  error?: string;
  status: number;
};

export async function assignTeacherToChapter(
  teacherId: string,
  chapterId: string
): Promise<AssignTeacherResult> {
  const session = await requireAdmin();
  if (!isCanonicalUuid(teacherId) || !isCanonicalUuid(chapterId)) {
    return {
      success: false,
      message: "استاد یا فصل انتخاب‌شده معتبر نیست.",
      code: "INVALID_INPUT",
      error: "استاد یا فصل انتخاب‌شده معتبر نیست.",
      status: 400,
    };
  }

  // Verify the user being assigned actually has the teacher role.
  const roleCheck = await db.query(
    `SELECT role FROM users WHERE id = $1 LIMIT 1`,
    [teacherId]
  );
  if (!roleCheck.rows[0] || roleCheck.rows[0].role !== "teacher") {
    return {
      success: false,
      message: "کاربر انتخاب‌شده نقش استاد ندارد.",
      code: "ROLE_CONFLICT",
      error: "کاربر انتخاب‌شده نقش استاد ندارد.",
      status: 400,
    };
  }

  try {
    const result = await db.query<{ id: string }>(
      `INSERT INTO lms_teacher_chapter_assignments (teacher_id, chapter_id, assigned_by)
       VALUES ($1, $2, $3)
       ON CONFLICT (chapter_id)
         DO UPDATE SET teacher_id = EXCLUDED.teacher_id,
                       assigned_by = EXCLUDED.assigned_by,
                       assigned_at = NOW()
       RETURNING id`,
      [teacherId, chapterId, session.user_id]
    );

    return {
      success: true,
      message: "استاد فصل با موفقیت ثبت شد.",
      assignment_id: result.rows[0].id,
      status: 200,
    };
  } catch (error) {
    console.error(
      "teacher_chapter_assignment_failed",
      error instanceof Error ? error.message : "unknown error",
    );
    return {
      success: false,
      message: "ثبت استاد فصل انجام نشد. لطفاً دوباره تلاش کنید.",
      code: "DATABASE_ERROR",
      error: "ثبت استاد فصل انجام نشد. لطفاً دوباره تلاش کنید.",
      status: 500,
    };
  }
}
