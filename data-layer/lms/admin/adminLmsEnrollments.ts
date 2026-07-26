"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";

export type LmsEnrollmentRow = {
  id: string;
  user_id: string;
  course_id: string;
  enrolled_at: string;
  phone: string;
  first_name: string | null;
  last_name: string | null;
  course_title: string;
  course_slug: string;
};

export async function adminGetLmsEnrollments(courseId?: string): Promise<LmsEnrollmentRow[]> {
  await requireAdmin();

  const params: string[] = [];
  let filter = "";
  if (courseId) {
    params.push(courseId);
    filter = `AND e.course_id = $${params.length}`;
  }

  const result = await db.query<LmsEnrollmentRow>(
    `SELECT e.id, e.user_id, e.course_id, e.enrolled_at,
            u.phone, ui.first_name, ui.last_name,
            c.title AS course_title, c.slug AS course_slug
       FROM lms_enrollments e
       JOIN users       u  ON u.id  = e.user_id::uuid
  LEFT JOIN users_info  ui ON ui.user_id = e.user_id::uuid
       JOIN lms_courses c  ON c.id  = e.course_id
      WHERE 1=1 ${filter}
      ORDER BY e.enrolled_at DESC`,
    params
  );
  return result.rows;
}

export async function adminEnrollUser(phone: string, courseId: string): Promise<{ error?: string }> {
  await requireAdmin();

  const userRow = await db.query<{ id: string }>(
    `SELECT id FROM users WHERE phone = $1 LIMIT 1`,
    [phone]
  );
  if (!userRow.rows[0]) return { error: "کاربری با این شماره یافت نشد" };

  try {
    await db.query(
      `INSERT INTO lms_enrollments (user_id, course_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, course_id) DO NOTHING`,
      [userRow.rows[0].id, courseId]
    );
    revalidatePath("/admin/lms/enrollments");
    revalidatePath("/admin/lms/assignments/mentor");
    return {};
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Unknown error" };
  }
}

export async function adminUnenrollUser(enrollmentId: string): Promise<void> {
  await requireAdmin();
  await db.query(`DELETE FROM lms_enrollments WHERE id = $1`, [enrollmentId]);
  revalidatePath("/admin/lms/enrollments");
}
