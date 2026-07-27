"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import {
  parseAdminPagination,
  toAdminPaginatedResult,
  type AdminPaginatedResult,
} from "@/lib/adminPagination";

export type AdminOrder = {
  uuid: string;
  status: string;
  pay: string | null;
  user_id: string;
  phone: string;
  first_name: string | null;
  last_name: string | null;
  courses_id: string[];
};

export async function getAllOrders(
  statusFilter?: string,
  page?: string | number,
): Promise<AdminPaginatedResult<AdminOrder> & { totalRevenue: number }> {
  await requireAdmin();
  const pagination = parseAdminPagination(page);
  const params = [
    statusFilter ?? null,
    pagination.pageSize,
    pagination.offset,
  ];
  const [ordersResult, summaryResult] = await Promise.all([
    db.query<AdminOrder>(
      `
      SELECT
        c.uuid,
        c.status,
        c.pay,
        c.user_id,
        u.phone,
        ui.first_name,
        ui.last_name,
        c.courses_id
      FROM cart c
      JOIN users u ON u.id = c.user_id
      LEFT JOIN users_info ui ON ui.user_id = c.user_id
      WHERE ($1::text IS NULL OR c.status = $1)
      ORDER BY c.uuid DESC
      LIMIT $2 OFFSET $3
      `,
      params,
    ),
    db.query<{ total: number; total_revenue: string }>(
      `
      SELECT
        COUNT(*)::int AS total,
        COALESCE(SUM(pay) FILTER (WHERE status = 'completed'), 0)::text
          AS total_revenue
      FROM cart
      WHERE ($1::text IS NULL OR status = $1)
      `,
      [statusFilter ?? null],
    ),
  ]);

  const summary = summaryResult.rows[0];
  return {
    ...toAdminPaginatedResult(
      ordersResult.rows,
      summary.total,
      pagination,
    ),
    totalRevenue: Number(summary.total_revenue),
  };
}
