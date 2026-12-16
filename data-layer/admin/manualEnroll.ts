"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";
import { isCanonicalUuid } from "@/lib/lmsCommunication";
import type { AdminMutationResult } from "@/lib/adminMutation";

export async function manualEnroll(
  userId: string,
  courseId: string,
): Promise<AdminMutationResult<{ created: boolean }>> {
  await requireAdmin();
  if (!isCanonicalUuid(userId) || !isCanonicalUuid(courseId)) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "شناسه کاربر یا دوره معتبر نیست.",
    };
  }
  const references = await db.query(
    `SELECT
       EXISTS (SELECT 1 FROM users WHERE id = $1) AS user_exists,
       EXISTS (SELECT 1 FROM courses WHERE id = $2) AS course_exists`,
    [userId, courseId],
  );
  if (!references.rows[0]?.user_exists || !references.rows[0]?.course_exists) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "کاربر یا دوره موردنظر یافت نشد.",
    };
  }
  const inserted = await db.query(
    `
    INSERT INTO enrollments (user_id, course_id)
    VALUES ($1, $2)
    ON CONFLICT DO NOTHING
    RETURNING user_id
    `,
    [userId, courseId],
  );
  revalidatePath("/admin/users");
  const created = inserted.rowCount === 1;
  return {
    success: true,
    code: created ? undefined : "ALREADY_EXISTS",
    message: created
      ? "ثبت‌نام کاربر با موفقیت انجام شد."
      : "این کاربر از قبل در دوره ثبت‌نام شده است.",
    data: { created },
  };
}

export async function revokeEnrollment(
  userId: string,
  courseId: string,
): Promise<AdminMutationResult> {
  await requireAdmin();
  if (!isCanonicalUuid(userId) || !isCanonicalUuid(courseId)) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "شناسه کاربر یا دوره معتبر نیست.",
    };
  }
  const deleted = await db.query(
    `DELETE FROM enrollments
      WHERE user_id = $1 AND course_id = $2
      RETURNING user_id`,
    [userId, courseId],
  );
  if (!deleted.rows[0]) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "ثبت‌نام موردنظر یافت نشد.",
    };
  }
  revalidatePath("/admin/users");
  return { success: true, message: "ثبت‌نام کاربر لغو شد." };
}

export async function manualEnrollAction(
  userId: string,
  courseId: string,
  _formData: FormData,
): Promise<void> {
  void _formData;
  await manualEnroll(userId, courseId);
}
