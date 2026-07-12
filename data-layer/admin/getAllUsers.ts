"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";

export type AdminUser = {
  id: string;
  phone: string;
  role: string;
  first_name: string | null;
  last_name: string | null;
  national_code: string | null;
  company_name: string | null;
  signup_model: string | null;
  enrolled_courses: number;
};

export async function getAllUsers(
  search?: string,
  page = 1,
  pageSize = 20
): Promise<{ users: AdminUser[]; total: number }> {
  await requireAdmin();
  const offset = (page - 1) * pageSize;
  const searchParam = search ? `%${search}%` : null;

  const [usersResult, countResult] = await Promise.all([
    db.query(
      `
      SELECT
        u.id,
        u.phone,
        u.role,
        ui.first_name,
        ui.last_name,
        ui.national_code,
        ui.company_name,
        ui.signup_model,
        (SELECT COUNT(*) FROM enrollments e WHERE e.user_id = u.id)::int AS enrolled_courses
      FROM users u
      LEFT JOIN users_info ui ON ui.user_id = u.id
      WHERE ($1::text IS NULL
        OR u.phone ILIKE $1
        OR ui.first_name ILIKE $1
        OR ui.last_name ILIKE $1)
      ORDER BY u.id DESC
      LIMIT $2 OFFSET $3
      `,
      [searchParam, pageSize, offset]
    ),
    db.query(
      `
      SELECT COUNT(*)::int AS total
      FROM users u
      LEFT JOIN users_info ui ON ui.user_id = u.id
      WHERE ($1::text IS NULL
        OR u.phone ILIKE $1
        OR ui.first_name ILIKE $1
        OR ui.last_name ILIKE $1)
      `,
      [searchParam]
    ),
  ]);

  return {
    users: usersResult.rows as AdminUser[],
    total: countResult.rows[0].total as number,
  };
}
