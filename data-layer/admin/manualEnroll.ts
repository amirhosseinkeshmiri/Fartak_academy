"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";

export async function manualEnroll(userId: string, courseId: string) {
  await requireAdmin();
  await db.query(
    `
    INSERT INTO enrollments (user_id, course_id)
    VALUES ($1, $2)
    ON CONFLICT DO NOTHING
    `,
    [userId, courseId]
  );
  revalidatePath("/admin/users");
}

export async function revokeEnrollment(userId: string, courseId: string) {
  await requireAdmin();
  await db.query(
    `DELETE FROM enrollments WHERE user_id = $1 AND course_id = $2`,
    [userId, courseId]
  );
  revalidatePath("/admin/users");
}
