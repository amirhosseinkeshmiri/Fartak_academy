"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";
import { isCanonicalUuid } from "@/lib/lmsCommunication";
import {
  isValidIranianMobile,
  normalizeIranianPhone,
  type AdminMutationResult,
} from "@/lib/adminMutation";
import {
  parseAdminPagination,
  toAdminPaginatedResult,
  type AdminPaginatedResult,
} from "@/lib/adminPagination";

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

export async function adminGetLmsEnrollments(
  courseId?: string,
  page?: string | number,
): Promise<AdminPaginatedResult<LmsEnrollmentRow>> {
  await requireAdmin();
  const pagination = parseAdminPagination(page);

  const filterParams: string[] = [];
  let filter = "";
  if (courseId) {
    filterParams.push(courseId);
    filter = `AND e.course_id = $1`;
  }

  const limitIndex = filterParams.length + 1;
  const offsetIndex = filterParams.length + 2;
  const [rowsResult, countResult] = await Promise.all([
    db.query<LmsEnrollmentRow>(
      `SELECT e.id, e.user_id, e.course_id, e.enrolled_at,
              u.phone, ui.first_name, ui.last_name,
              c.title AS course_title, c.slug AS course_slug
         FROM lms_enrollments e
         JOIN users       u  ON u.id  = e.user_id::uuid
    LEFT JOIN users_info  ui ON ui.user_id = e.user_id::uuid
         JOIN lms_courses c  ON c.id  = e.course_id
        WHERE 1=1 ${filter}
        ORDER BY e.enrolled_at DESC, e.id DESC
        LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
      [...filterParams, pagination.pageSize, pagination.offset],
    ),
    db.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total
         FROM lms_enrollments e
        WHERE 1=1 ${filter}`,
      filterParams,
    ),
  ]);
  return toAdminPaginatedResult(
    rowsResult.rows,
    countResult.rows[0].total,
    pagination,
  );
}

export type EnrollmentMutationResult = AdminMutationResult<{
  created: boolean;
}>;

export async function adminEnrollUser(
  phone: string,
  courseId: string,
): Promise<EnrollmentMutationResult> {
  await requireAdmin();
  const normalizedPhone = normalizeIranianPhone(phone);
  if (!isValidIranianMobile(normalizedPhone)) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم داشته باشد.",
      fieldErrors: { phone: ["شماره موبایل معتبر وارد کنید."] },
    };
  }
  if (!isCanonicalUuid(courseId)) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "دوره آموزشی انتخاب‌شده معتبر نیست.",
      fieldErrors: { courseId: ["یک دوره معتبر انتخاب کنید."] },
    };
  }

  const userRow = await db.query<{ id: string }>(
    `SELECT id FROM users WHERE phone = $1 LIMIT 1`,
    [normalizedPhone],
  );
  if (!userRow.rows[0]) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "کاربری با این شماره یافت نشد.",
    };
  }

  try {
    const inserted = await db.query(
      `INSERT INTO lms_enrollments (user_id, course_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, course_id) DO NOTHING
       RETURNING id`,
      [userRow.rows[0].id, courseId],
    );
    revalidatePath("/admin/lms/enrollments");
    revalidatePath("/admin/lms/assignments/mentor");
    const created = inserted.rowCount === 1;
    return {
      success: true,
      data: { created },
      code: created ? undefined : "ALREADY_EXISTS",
      message: created
        ? "دسترسی آموزشی کاربر با موفقیت ثبت شد."
        : "این کاربر از قبل به دوره آموزشی دسترسی دارد.",
    };
  } catch (err) {
    console.error(
      "admin_lms_enrollment_failed",
      err instanceof Error ? err.message : "unknown error",
    );
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "افزودن دسترسی انجام نشد. لطفاً دوباره تلاش کنید.",
    };
  }
}

export async function adminUnenrollUser(
  enrollmentId: string,
): Promise<AdminMutationResult> {
  await requireAdmin();
  if (!isCanonicalUuid(enrollmentId)) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "شناسه دسترسی آموزشی معتبر نیست.",
    };
  }
  try {
    const deleted = await db.query(
      `DELETE FROM lms_enrollments WHERE id = $1 RETURNING id`,
      [enrollmentId],
    );
    if (!deleted.rows[0]) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "دسترسی آموزشی موردنظر یافت نشد.",
      };
    }
    revalidatePath("/admin/lms/enrollments");
    revalidatePath("/admin/lms/assignments/mentor");
    return { success: true, message: "دسترسی آموزشی کاربر لغو شد." };
  } catch (error) {
    console.error(
      "admin_lms_unenrollment_failed",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "لغو دسترسی آموزشی انجام نشد.",
    };
  }
}

export async function adminUnenrollUserAction(
  enrollmentId: string,
  _previousState: AdminMutationResult,
  _formData: FormData,
): Promise<AdminMutationResult> {
  void _previousState;
  void _formData;
  return adminUnenrollUser(enrollmentId);
}
