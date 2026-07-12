"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";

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
  statusFilter?: string
): Promise<AdminOrder[]> {
  await requireAdmin();
  const result = await db.query(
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
    LIMIT 200
    `,
    [statusFilter ?? null]
  );

  return result.rows as AdminOrder[];
}
