"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import {
  parseAdminPagination,
  toAdminPaginatedResult,
  type AdminPaginatedResult,
} from "@/lib/adminPagination";

export type EnrollmentRow = {
  full_name: string;
  full_name_en: string;
  phone: string;
  national_code: string | null;
  age: number | null;
  gender: string | null;
  company_name: string | null;
  company_name_en: string | null;
  signup_model: string | null;
  course_title: string;
  course_price: number;
  enrolled_at: string;
  amount_paid_tomans: number | null;
};

export type UserDetailReport = {
  user_id: string;
  full_name: string;
  full_name_en: string;
  phone: string;
  national_code: string | null;
  age: number | null;
  gender: string | null;
  company_name: string | null;
  company_name_en: string | null;
  signup_model: string | null;
  registered_at: string | null;
  total_enrolled: number;
  enrollments: {
    course_title: string;
    course_price: number;
    enrolled_at: string;
    amount_paid_tomans: number | null;
  }[];
};

export async function getUserEnrollmentReport(
  userId: string
): Promise<UserDetailReport | null> {
  await requireAdmin();

  const result = await db.query(
    `
    SELECT
      u.id                                                           AS user_id,
      u.phone,
      u.created_at                                                   AS registered_at,
      COALESCE(
        NULLIF(TRIM(COALESCE(ui.first_name,'') || ' ' || COALESCE(ui.last_name,'')), ''),
        u.phone
      )                                                              AS full_name,
      NULLIF(TRIM(COALESCE(ui.first_name_en,'') || ' ' || COALESCE(ui.last_name_en,'')), '')
                                                                     AS full_name_en,
      ui.national_code,
      ui.age,
      CASE ui.gender WHEN 'man' THEN 'آقا' WHEN 'woman' THEN 'خانم' END
                                                                     AS gender,
      ui.company_name,
      ui.company_name_en,
      ui.signup_model,
      COUNT(e.id)::int                                               AS total_enrolled,
      COALESCE(
        json_agg(
          json_build_object(
            'course_title',       c.title,
            'course_price',       c.price,
            'enrolled_at',        e.enrolled_at,
            'amount_paid_tomans', (
              SELECT ca.pay / 10
              FROM cart ca
              WHERE ca.user_id   = u.id
                AND ca.status    = 'completed'
                AND e.course_id  = ANY(COALESCE(ca.locked_courses_id, ca.courses_id))
              LIMIT 1
            )
          ) ORDER BY e.enrolled_at DESC
        ) FILTER (WHERE e.id IS NOT NULL),
        '[]'::json
      )                                                              AS enrollments
    FROM users u
    LEFT JOIN users_info ui ON ui.user_id = u.id
    LEFT JOIN enrollments e  ON e.user_id  = u.id
    LEFT JOIN courses     c  ON c.id       = e.course_id
    WHERE u.id = $1
    GROUP BY u.id, u.phone, u.created_at,
             ui.first_name, ui.last_name, ui.first_name_en, ui.last_name_en,
             ui.national_code, ui.age, ui.gender,
             ui.company_name, ui.company_name_en, ui.signup_model
    `,
    [userId]
  );

  if (result.rows.length === 0) return null;
  return result.rows[0] as UserDetailReport;
}

export async function getEnrollmentsReportPage(
  page?: string | number,
): Promise<AdminPaginatedResult<EnrollmentRow>> {
  await requireAdmin();
  const pagination = parseAdminPagination(page);

  const [rowsResult, countResult] = await Promise.all([
    db.query<EnrollmentRow>(`
    SELECT
      COALESCE(
        NULLIF(TRIM(COALESCE(ui.first_name,'') || ' ' || COALESCE(ui.last_name,'')), ''),
        u.phone
      )                                                                AS full_name,
      NULLIF(TRIM(COALESCE(ui.first_name_en,'') || ' ' || COALESCE(ui.last_name_en,'')), '')
                                                                       AS full_name_en,
      u.phone,
      ui.national_code,
      ui.age,
      CASE ui.gender WHEN 'man' THEN 'آقا' WHEN 'woman' THEN 'خانم' END AS gender,
      ui.company_name,
      ui.company_name_en,
      ui.signup_model,
      c.title                                                          AS course_title,
      c.price                                                          AS course_price,
      e.enrolled_at,
      (
        SELECT ca.pay / 10
        FROM cart ca
        WHERE ca.user_id  = u.id
          AND ca.status   = 'completed'
          AND e.course_id = ANY(COALESCE(ca.locked_courses_id, ca.courses_id))
        LIMIT 1
      )                                                                AS amount_paid_tomans
    FROM enrollments e
    JOIN      users      u  ON u.id       = e.user_id
    LEFT JOIN users_info ui ON ui.user_id = u.id
    JOIN      courses    c  ON c.id       = e.course_id
    ORDER BY e.enrolled_at DESC, e.id DESC
    LIMIT $1 OFFSET $2
  `, [pagination.pageSize, pagination.offset]),
    db.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM enrollments`,
    ),
  ]);

  return toAdminPaginatedResult(
    rowsResult.rows,
    countResult.rows[0].total,
    pagination,
  );
}

// The administrator export is an explicit full-dataset operation. Keep it
// separate from the bounded browser list so pagination cannot truncate files.
export async function getAllEnrollmentsReport(): Promise<EnrollmentRow[]> {
  await requireAdmin();
  const result = await db.query<EnrollmentRow>(`
    SELECT
      COALESCE(
        NULLIF(TRIM(COALESCE(ui.first_name,'') || ' ' || COALESCE(ui.last_name,'')), ''),
        u.phone
      )                                                                AS full_name,
      NULLIF(TRIM(COALESCE(ui.first_name_en,'') || ' ' || COALESCE(ui.last_name_en,'')), '')
                                                                       AS full_name_en,
      u.phone,
      ui.national_code,
      ui.age,
      CASE ui.gender WHEN 'man' THEN 'آقا' WHEN 'woman' THEN 'خانم' END AS gender,
      ui.company_name,
      ui.company_name_en,
      ui.signup_model,
      c.title                                                          AS course_title,
      c.price                                                          AS course_price,
      e.enrolled_at,
      (
        SELECT ca.pay / 10
        FROM cart ca
        WHERE ca.user_id  = u.id
          AND ca.status   = 'completed'
          AND e.course_id = ANY(COALESCE(ca.locked_courses_id, ca.courses_id))
        LIMIT 1
      )                                                                AS amount_paid_tomans
    FROM enrollments e
    JOIN      users      u  ON u.id       = e.user_id
    LEFT JOIN users_info ui ON ui.user_id = u.id
    JOIN      courses    c  ON c.id       = e.course_id
    ORDER BY e.enrolled_at DESC, e.id DESC
  `);
  return result.rows;
}
