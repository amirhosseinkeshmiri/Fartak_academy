"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { redirect } from "next/navigation";

export async function deleteUser(userId: string): Promise<void> {
  await requireAdmin();

  const client = await db.connect();
  try {
    await client.query("BEGIN");

    // certificates.user_id references users_info.id (PK), not users.id.
    // Other legacy child tables reference users_info.user_id = users.id.
    const infoRow = await client.query(
      `SELECT id FROM users_info WHERE user_id = $1 LIMIT 1`,
      [userId],
    );
    const usersInfoId: string | null = infoRow.rows[0]?.id ?? null;

    if (usersInfoId) {
      await client.query(`DELETE FROM certificates WHERE user_id = $1`, [usersInfoId]);
    }
    await client.query(`DELETE FROM enrollments WHERE user_id = $1`, [userId]);
    await client.query(`DELETE FROM cart WHERE user_id = $1`, [userId]);
    await client.query(`DELETE FROM users_info WHERE user_id = $1`, [userId]);
    // Valid LMS references intentionally block this delete. The transaction
    // rolls back all preceding legacy deletes rather than orphaning LMS data.
    await client.query(`DELETE FROM users WHERE id = $1`, [userId]);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  redirect("/admin/users");
}
