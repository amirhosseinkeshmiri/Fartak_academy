"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { isCanonicalUuid } from "@/lib/lmsCommunication";
import type { AdminMutationResult } from "@/lib/adminMutation";

export async function deleteUser(userId: string): Promise<AdminMutationResult> {
  await requireAdmin();
  if (!isCanonicalUuid(userId)) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "شناسه کاربر معتبر نیست.",
    };
  }

  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const user = await client.query(
      `SELECT id FROM users WHERE id = $1 FOR UPDATE`,
      [userId],
    );
    if (!user.rows[0]) {
      await client.query("ROLLBACK");
      return {
        success: false,
        code: "NOT_FOUND",
        message: "کاربر موردنظر یافت نشد.",
      };
    }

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
    return { success: true, message: "کاربر با موفقیت حذف شد." };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    const databaseCode =
      typeof err === "object" && err && "code" in err
        ? String(err.code)
        : undefined;
    console.error("admin_user_delete_failed", { userId, databaseCode });
    if (databaseCode === "23503") {
      return {
        success: false,
        code: "DEPENDENCY_BLOCKED",
        message:
          "این کاربر دارای سوابق آموزشی فعال است و تا زمانی که وابستگی‌ها باقی هستند قابل حذف نیست.",
      };
    }
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "حذف کاربر انجام نشد. لطفاً دوباره تلاش کنید.",
    };
  } finally {
    client.release();
  }
}

export async function deleteUserAction(
  userId: string,
  _previousState: AdminMutationResult,
  _formData: FormData,
): Promise<AdminMutationResult> {
  void _previousState;
  void _formData;
  return deleteUser(userId);
}
