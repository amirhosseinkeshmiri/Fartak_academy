"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";
import { isCanonicalUuid } from "@/lib/lmsCommunication";
import type { AdminMutationResult } from "@/lib/adminMutation";

export async function updateUserRole(
  userId: string,
  role: "user" | "admin" | "teacher" | "mentor",
): Promise<AdminMutationResult> {
  await requireAdmin();
  if (
    !isCanonicalUuid(userId) ||
    !["user", "admin", "teacher", "mentor"].includes(role)
  ) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "کاربر یا نقش انتخاب‌شده معتبر نیست.",
    };
  }
  const updated = await db.query(
    `UPDATE users SET role = $1 WHERE id = $2 RETURNING id`,
    [role, userId],
  );
  if (!updated.rows[0]) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "کاربر موردنظر یافت نشد.",
    };
  }
  revalidatePath("/admin/users");
  return { success: true, message: "نقش کاربر به‌روزرسانی شد." };
}

export async function updateUserRoleAction(
  userId: string,
  role: "user" | "admin" | "teacher" | "mentor",
  _formData: FormData,
): Promise<void> {
  void _formData;
  await updateUserRole(userId, role);
}
