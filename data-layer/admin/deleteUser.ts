"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { redirect } from "next/navigation";

export async function deleteUser(userId: string): Promise<void> {
  await requireAdmin();

  // certificates.user_id references users_info.id (PK), not users.id.
  // All other child tables (enrollments, cart) reference users_info.user_id = users.id.
  const infoRow = await db.query(
    `SELECT id FROM users_info WHERE user_id = $1 LIMIT 1`,
    [userId]
  );
  const usersInfoId: string | null = infoRow.rows[0]?.id ?? null;

  await db.query("BEGIN");
  try {
    if (usersInfoId) {
      await db.query(`DELETE FROM certificates WHERE user_id = $1`, [usersInfoId]);
    }
    await db.query(`DELETE FROM enrollments WHERE user_id = $1`, [userId]);
    await db.query(`DELETE FROM cart WHERE user_id = $1`, [userId]);
    await db.query(`DELETE FROM users_info WHERE user_id = $1`, [userId]);
    await db.query(`DELETE FROM users WHERE id = $1`, [userId]);
    await db.query("COMMIT");
  } catch (err) {
    await db.query("ROLLBACK");
    throw err;
  }

  redirect("/admin/users");
}
