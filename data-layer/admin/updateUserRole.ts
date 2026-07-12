"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";

export async function updateUserRole(userId: string, role: "user" | "admin" | "teacher" | "mentor") {
  await requireAdmin();
  await db.query(`UPDATE users SET role = $1 WHERE id = $2`, [role, userId]);
  revalidatePath("/admin/users");
}
