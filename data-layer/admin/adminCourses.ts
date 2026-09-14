"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";
import type { AdminCourse } from "@/features/courses/types/course";
import {
  isValidCourseId,
  shouldArchiveCourse,
  type CourseDependencies,
} from "@/lib/courseDeletion";
import {
  validateRequiredText,
  type AdminMutationResult,
} from "@/lib/adminMutation";
import {
  isCourseCommercialStatus,
  type CourseCommercialStatus,
} from "@/lib/courseCommercialStatus";

export type AdminDeleteCourseResult = {
  status: "idle" | "deleted" | "archived" | "error";
  message: string;
  code?: "INVALID_ID" | "UNAUTHORIZED" | "NOT_FOUND" | "DATABASE_ERROR";
};

// Returns null for empty/whitespace strings so they are stored as SQL NULL.
// Returns the trimmed string for valid values.
function nullify(value: string | null | undefined): string | null {
  if (!value || !value.trim()) return null;
  return value.trim();
}

function validateDisplayStudentCount(value: number): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error("Public student count must be a non-negative integer");
  }
}

function validateDisplayCourseDate(value: string): void {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new Error("Course date must be a valid date");
  }

  const [, year, month, day] = match;
  const parsed = new Date(
    Date.UTC(Number(year), Number(month) - 1, Number(day)),
  );
  if (
    parsed.getUTCFullYear() !== Number(year) ||
    parsed.getUTCMonth() + 1 !== Number(month) ||
    parsed.getUTCDate() !== Number(day)
  ) {
    throw new Error("Course date must be a valid date");
  }
}

function validateCourseFields(
  data: Partial<{
    title: string;
    title_en: string;
    description: string;
    teacher: string;
    price: number;
    status: string;
    commercial_status: CourseCommercialStatus;
    duration: number;
    href: string;
    display_student_count: number;
    display_course_date: string;
  }>,
): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const [field, label, max] of [
    ["title", "عنوان فارسی", 200],
    ["title_en", "عنوان انگلیسی", 200],
    ["teacher", "نام مدرس", 200],
    ["href", "آدرس صفحه", 200],
  ] as const) {
    if (data[field] !== undefined) {
      const error = validateRequiredText(data[field], { label, max });
      if (error) errors[field] = [error];
    }
  }
  if (
    data.price !== undefined &&
    (!Number.isFinite(data.price) || data.price < 0)
  ) {
    errors.price = ["قیمت باید یک عدد نامنفی باشد."];
  }
  if (
    data.duration !== undefined &&
    (!Number.isSafeInteger(data.duration) || data.duration < 0)
  ) {
    errors.duration = ["مدت دوره باید یک عدد صحیح نامنفی باشد."];
  }
  if (
    data.status !== undefined &&
    !["active", "soon", "inactive", "archived"].includes(data.status)
  ) {
    errors.status = ["وضعیت دوره معتبر نیست."];
  }
  if (
    data.commercial_status !== undefined &&
    !isCourseCommercialStatus(data.commercial_status)
  ) {
    errors.commercial_status = ["وضعیت تجاری دوره معتبر نیست."];
  }
  try {
    if (data.display_student_count !== undefined) {
      validateDisplayStudentCount(data.display_student_count);
    }
  } catch {
    errors.display_student_count = [
      "تعداد عمومی دانشجویان باید یک عدد صحیح نامنفی باشد.",
    ];
  }
  try {
    if (data.display_course_date !== undefined) {
      validateDisplayCourseDate(data.display_course_date);
    }
  } catch {
    errors.display_course_date = ["تاریخ نمایش دوره معتبر نیست."];
  }
  return errors;
}

export async function adminGetAllCourses(): Promise<AdminCourse[]> {
  await requireAdmin();
  const result = await db.query(
    `
    SELECT
      id, title, title_en, description, teacher,
      thumbnail_url AS image, price::float8 AS price, status,
      COALESCE(
        to_jsonb(courses)->>'commercial_status',
        'in_progress'
      ) AS commercial_status,
      created_at,
      display_course_date::text AS display_course_date,
      display_student_count::int AS students,
      display_student_count::int AS display_student_count,
      (
        SELECT COUNT(*)::int
        FROM enrollments e
        WHERE e.course_id = courses.id
      ) AS actual_student_count,
      duration::int AS duration, href, sign_href, spot_license
    FROM courses
    ORDER BY created_at DESC
    `,
  );
  return result.rows as AdminCourse[];
}

export async function adminCreateCourse(data: {
  title: string;
  title_en: string;
  description: string;
  teacher: string;
  image: string;
  price: number;
  status: string;
  commercial_status: CourseCommercialStatus;
  duration: number;
  href: string;
  sign_href: string;
  spot_license: string;
  display_student_count: number;
  display_course_date: string;
}): Promise<AdminMutationResult<{ id: string }>> {
  await requireAdmin();
  const fieldErrors = validateCourseFields(data);
  if (Object.keys(fieldErrors).length) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "اطلاعات دوره را بررسی کنید.",
      fieldErrors,
    };
  }

  try {
    const created = await db.query<{ id: string }>(
      `
    INSERT INTO courses
      (
        title, title_en, description, teacher, thumbnail_url, price, status,
        commercial_status,
        duration, href, sign_href, spot_license, display_student_count,
        display_course_date
      )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
    RETURNING id
    `,
      [
        data.title,
        data.title_en,
        data.description,
        data.teacher,
        nullify(data.image), // empty string → NULL
        data.price,
        data.status,
        data.commercial_status,
        data.duration,
        data.href,
        nullify(data.sign_href), // empty string → NULL
        nullify(data.spot_license), // empty string → NULL
        data.display_student_count,
        data.display_course_date,
      ],
    );
    revalidatePath("/admin/courses");
    revalidatePath("/courses");
    return {
      success: true,
      message: "دوره با موفقیت ایجاد شد.",
      data: { id: created.rows[0].id },
    };
  } catch (error) {
    console.error(
      "admin_course_create_failed",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "ایجاد دوره انجام نشد. لطفاً دوباره تلاش کنید.",
    };
  }
}

export async function adminGetCourseById(
  id: string,
): Promise<AdminCourse | null> {
  await requireAdmin();
  const result = await db.query(
    `
    SELECT
      id, title, title_en, description, teacher,
      thumbnail_url AS image, price::float8 AS price, status,
      COALESCE(
        to_jsonb(courses)->>'commercial_status',
        'in_progress'
      ) AS commercial_status,
      created_at,
      display_course_date::text AS display_course_date,
      display_student_count::int AS students,
      display_student_count::int AS display_student_count,
      (
        SELECT COUNT(*)::int
        FROM enrollments e
        WHERE e.course_id = courses.id
      ) AS actual_student_count,
      duration::int AS duration, href, sign_href, spot_license
    FROM courses
    WHERE courses.id = $1
    `,
    [id],
  );
  return (result.rows[0] as AdminCourse) ?? null;
}

export async function adminUpdateCourse(
  id: string,
  data: Partial<{
    title: string;
    title_en: string;
    description: string;
    teacher: string;
    image: string;
    price: number;
    status: string;
    commercial_status: CourseCommercialStatus;
    duration: number;
    href: string;
    sign_href: string;
    spot_license: string;
    display_student_count: number;
    display_course_date: string;
  }>,
): Promise<AdminMutationResult> {
  await requireAdmin();
  if (!isValidCourseId(id)) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "شناسه دوره معتبر نیست.",
    };
  }
  const fieldErrors = validateCourseFields(data);
  if (Object.keys(fieldErrors).length) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "اطلاعات دوره را بررسی کنید.",
      fieldErrors,
    };
  }

  // Map application-side field names to DB column names.
  const columnMap: Record<string, string> = { image: "thumbnail_url" };

  // Build the list of (columnName, value) pairs to include in the UPDATE.
  // Rules:
  //   - undefined → skip (field not present in the submitted form, leave DB unchanged)
  //   - empty-string image or sign_href → null (store as SQL NULL)
  //   - all other values → pass through unchanged
  //
  // We cast Object.entries to [string, unknown][] to avoid TypeScript's `in`-based
  // narrowing, which would otherwise make the property type incompatible with null.
  const entries: Array<[string, unknown]> = [];
  for (const [key, val] of Object.entries(data) as [string, unknown][]) {
    if (val === undefined) continue;
    const colName = columnMap[key] ?? key;
    const colVal =
      (key === "image" || key === "sign_href" || key === "spot_license") &&
      typeof val === "string"
        ? val.trim() || null // empty / whitespace → SQL NULL
        : val;
    entries.push([colName, colVal]);
  }

  if (!entries.length) {
    return {
      success: true,
      code: "NO_CHANGE",
      message: "تغییری برای ذخیره وجود ندارد.",
    };
  }

  const fields = entries.map(([col], i) => `${col} = $${i + 2}`).join(", ");
  const values = entries.map(([, v]) => v);

  try {
    const updated = await db.query(
      `UPDATE courses SET ${fields} WHERE id = $1 RETURNING id`,
      [id, ...values],
    );
    if (!updated.rows[0]) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "دوره موردنظر یافت نشد.",
      };
    }
    revalidatePath("/admin/courses");
    revalidatePath("/courses");
    return { success: true, message: "دوره با موفقیت ویرایش شد." };
  } catch (error) {
    console.error(
      "admin_course_update_failed",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "ویرایش دوره انجام نشد. لطفاً دوباره تلاش کنید.",
    };
  }
}

export async function adminDeleteCourse(
  id: string,
  previousState: AdminDeleteCourseResult,
  formData: FormData,
): Promise<AdminDeleteCourseResult> {
  void previousState;
  void formData;

  if (!isValidCourseId(id)) {
    return {
      status: "error",
      code: "INVALID_ID",
      message: "شناسه دوره معتبر نیست.",
    };
  }

  try {
    await requireAdmin();
  } catch {
    return {
      status: "error",
      code: "UNAUTHORIZED",
      message: "شما اجازه حذف یا آرشیو کردن دوره را ندارید.",
    };
  }

  let client;
  try {
    client = await db.connect();
    await client.query("BEGIN");

    const course = await client.query<{ id: string }>(
      `SELECT id FROM courses WHERE id = $1 FOR UPDATE`,
      [id],
    );
    if (course.rowCount !== 1) {
      await client.query("ROLLBACK");
      return {
        status: "error",
        code: "NOT_FOUND",
        message: "دوره موردنظر پیدا نشد.",
      };
    }

    const dependencies = await client.query<CourseDependencies>(
      `
      SELECT
        EXISTS (SELECT 1 FROM enrollments WHERE course_id = $1) AS has_enrollment,
        EXISTS (SELECT 1 FROM certificates WHERE course_id = $1) AS has_certificate,
        EXISTS (
          SELECT 1
            FROM cart
           WHERE $1 = ANY(COALESCE(courses_id, ARRAY[]::uuid[]))
              OR $1 = ANY(COALESCE(locked_courses_id, ARRAY[]::uuid[]))
        ) AS has_cart_history,
        EXISTS (
          SELECT 1 FROM lms_courses WHERE commerce_course_id = $1
        ) AS has_lms_course
      `,
      [id],
    );

    const mustArchive = shouldArchiveCourse(dependencies.rows[0]);

    if (mustArchive) {
      await client.query(
        `
        UPDATE courses
           SET status = 'archived',
               is_listed = FALSE
         WHERE id = $1
        `,
        [id],
      );
    } else {
      await client.query(`DELETE FROM courses WHERE id = $1`, [id]);
    }

    await client.query("COMMIT");
    revalidatePath("/admin/courses");
    revalidatePath("/courses");

    return mustArchive
      ? {
          status: "archived",
          message:
            "این دوره سابقه خرید، ثبت‌نام، گواهی یا محتوای توانا دارد؛ برای حفظ سوابق آرشیو شد و دیگر قابل خرید نیست.",
        }
      : {
          status: "deleted",
          message: "دوره بدون سابقه با موفقیت حذف شد.",
        };
  } catch (error) {
    await client?.query("ROLLBACK").catch(() => undefined);
    console.error("admin_course_delete_failed", {
      courseId: id,
      databaseCode:
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        typeof error.code === "string"
          ? error.code
          : undefined,
    });
    return {
      status: "error",
      code: "DATABASE_ERROR",
      message:
        "حذف یا آرشیو دوره انجام نشد. لطفاً دوباره تلاش کنید یا گزارش سرور را بررسی کنید.",
    };
  } finally {
    client?.release();
  }
}
