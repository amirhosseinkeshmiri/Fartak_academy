"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";

export type AdminStats = {
  total_users: number;
  total_courses: number;
  total_enrollments: number;
  total_revenue: number;
  pending_orders: number;
};

export async function getAdminStats(): Promise<AdminStats> {
  await requireAdmin();
  const result = await db.query(`
    SELECT
      (SELECT COUNT(*) FROM users)::int                                      AS total_users,
      (SELECT COUNT(*) FROM courses)::int                                    AS total_courses,
      (SELECT COUNT(*) FROM enrollments)::int                                AS total_enrollments,
      (SELECT COALESCE(SUM(pay::numeric), 0) FROM cart WHERE status = 'completed')::int AS total_revenue,
      (SELECT COUNT(*) FROM cart WHERE status = 'pending')::int              AS pending_orders
  `);

  return result.rows[0] as AdminStats;
}
