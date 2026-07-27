"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";
import { LmsCourse } from "@/features/lms/courses/types/lmsCourse";
import { isCanonicalUuid } from "@/lib/lmsCommunication";
import {
  validateRequiredText,
  type AdminMutationResult,
} from "@/lib/adminMutation";

function nullify(v: string | null | undefined): string | null {
  if (!v || !v.trim()) return null;
  return v.trim();
}

const REVALIDATE_PATHS = ["/admin/lms/courses"];

export async function adminGetAllLmsCourses(): Promise<LmsCourse[]> {
  await requireAdmin();
  const result = await db.query<LmsCourse>(
    `SELECT id, slug, title, title_en, description, image, status, price::float8 AS price,
            instructor_name, instructor_bio, commerce_course_id, created_at, updated_at
       FROM lms_courses
      ORDER BY created_at DESC`
  );
  return result.rows;
}

export async function adminGetLmsCourseById(id: string): Promise<LmsCourse | null> {
  await requireAdmin();
  const result = await db.query<LmsCourse>(
    `SELECT id, slug, title, title_en, description, image, status, price::float8 AS price,
            instructor_name, instructor_bio, commerce_course_id, created_at, updated_at
       FROM lms_courses
      WHERE id = $1`,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function adminCreateLmsCourse(data: {
  slug: string;
  title: string;
  title_en: string;
  description: string;
  image: string;
  price: number;
  status: string;
  instructor_name: string;
  instructor_bio: string;
}): Promise<AdminMutationResult> {
  await requireAdmin();
  const titleError = validateRequiredText(data.title, {
    label: "عنوان دوره",
    min: 2,
    max: 200,
  });
  const slugError = validateRequiredText(data.slug, {
    label: "آدرس صفحه",
    min: 2,
    max: 120,
  });
  if (
    titleError ||
    slugError ||
    !Number.isFinite(data.price) ||
    data.price < 0 ||
    !["draft", "published", "archived"].includes(data.status)
  ) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: titleError ?? slugError ?? "اطلاعات دوره آموزشی معتبر نیست.",
      fieldErrors: {
        ...(titleError ? { title: [titleError] } : {}),
        ...(slugError ? { slug: [slugError] } : {}),
      },
    };
  }
  try {
    await db.query(
    `INSERT INTO lms_courses
       (slug, title, title_en, description, image, price, status, instructor_name, instructor_bio)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      data.slug.trim().toLowerCase(),
      data.title.trim(),
      nullify(data.title_en),
      nullify(data.description),
      nullify(data.image),
      data.price,
      data.status,
      nullify(data.instructor_name),
      nullify(data.instructor_bio),
    ]
  );
    REVALIDATE_PATHS.forEach((p) => revalidatePath(p));
    return { success: true, message: "دوره آموزشی با موفقیت ایجاد شد." };
  } catch (error) {
    const databaseCode =
      typeof error === "object" && error && "code" in error
        ? String(error.code)
        : undefined;
    console.error("admin_lms_course_create_failed", { databaseCode });
    return {
      success: false,
      code: databaseCode === "23505" ? "CONFLICT" : "DATABASE_ERROR",
      message:
        databaseCode === "23505"
          ? "این آدرس صفحه قبلاً برای دوره دیگری استفاده شده است."
          : "ایجاد دوره آموزشی انجام نشد.",
    };
  }
}

export async function adminUpdateLmsCourse(
  id: string,
  data: Partial<{
    slug: string;
    title: string;
    title_en: string;
    description: string;
    image: string;
    price: number;
    status: string;
    instructor_name: string;
    instructor_bio: string;
  }>
): Promise<AdminMutationResult> {
  await requireAdmin();
  if (!isCanonicalUuid(id)) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "شناسه دوره آموزشی معتبر نیست.",
    };
  }
  if (
    (data.title !== undefined &&
      validateRequiredText(data.title, {
        label: "عنوان دوره",
        min: 2,
        max: 200,
      })) ||
    (data.slug !== undefined &&
      validateRequiredText(data.slug, {
        label: "آدرس صفحه",
        min: 2,
        max: 120,
      })) ||
    (data.price !== undefined &&
      (!Number.isFinite(data.price) || data.price < 0)) ||
    (data.status !== undefined &&
      !["draft", "published", "archived"].includes(data.status))
  ) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "اطلاعات دوره آموزشی معتبر نیست.",
    };
  }

  const nullableFields = new Set(["image", "title_en", "description", "instructor_name", "instructor_bio"]);

  const entries: [string, unknown][] = [];
  for (const [key, val] of Object.entries(data)) {
    if (val === undefined) continue;
    const colVal =
      nullableFields.has(key) && typeof val === "string"
        ? (val.trim() || null)
        : val;
    entries.push([key, colVal]);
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
      `UPDATE lms_courses
          SET ${fields}, updated_at = NOW()
        WHERE id = $1
        RETURNING id`,
      [id, ...values],
    );
    if (!updated.rows[0]) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "دوره آموزشی موردنظر یافت نشد.",
      };
    }
    REVALIDATE_PATHS.forEach((p) => revalidatePath(p));
    return { success: true, message: "دوره آموزشی با موفقیت ویرایش شد." };
  } catch (error) {
    const databaseCode =
      typeof error === "object" && error && "code" in error
        ? String(error.code)
        : undefined;
    console.error("admin_lms_course_update_failed", { id, databaseCode });
    return {
      success: false,
      code: databaseCode === "23505" ? "CONFLICT" : "DATABASE_ERROR",
      message:
        databaseCode === "23505"
          ? "این آدرس صفحه قبلاً برای دوره دیگری استفاده شده است."
          : "ویرایش دوره آموزشی انجام نشد.",
    };
  }
}

export async function adminDeleteLmsCourse(
  id: string,
): Promise<AdminMutationResult> {
  await requireAdmin();
  if (!isCanonicalUuid(id)) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "شناسه دوره آموزشی معتبر نیست.",
    };
  }
  try {
    const deleted = await db.query(
      `DELETE FROM lms_courses WHERE id = $1 RETURNING id`,
      [id],
    );
    if (!deleted.rows[0]) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "دوره آموزشی موردنظر یافت نشد.",
      };
    }
    REVALIDATE_PATHS.forEach((p) => revalidatePath(p));
    return { success: true, message: "دوره آموزشی با موفقیت حذف شد." };
  } catch (error) {
    const databaseCode =
      typeof error === "object" && error && "code" in error
        ? String(error.code)
        : undefined;
    console.error("admin_lms_course_delete_failed", { id, databaseCode });
    if (databaseCode === "23503") {
      return {
        success: false,
        code: "DEPENDENCY_BLOCKED",
        message:
          "این دوره به اطلاعات دیگری وابسته است و در حال حاضر قابل حذف نیست.",
      };
    }
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "حذف دوره آموزشی انجام نشد. لطفاً دوباره تلاش کنید.",
    };
  }
}

export async function adminDeleteLmsCourseAction(
  id: string,
  _previousState: AdminMutationResult,
  _formData: FormData,
): Promise<AdminMutationResult> {
  void _previousState;
  void _formData;
  return adminDeleteLmsCourse(id);
}
