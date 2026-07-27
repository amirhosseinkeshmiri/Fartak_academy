"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";
import { LmsCourse } from "@/features/lms/courses/types/lmsCourse";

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
}): Promise<void> {
  await requireAdmin();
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
): Promise<void> {
  await requireAdmin();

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

  if (!entries.length) return;

  const fields = entries.map(([col], i) => `${col} = $${i + 2}`).join(", ");
  const values = entries.map(([, v]) => v);

  await db.query(
    `UPDATE lms_courses SET ${fields}, updated_at = NOW() WHERE id = $1`,
    [id, ...values]
  );
  REVALIDATE_PATHS.forEach((p) => revalidatePath(p));
}

export async function adminDeleteLmsCourse(id: string): Promise<void> {
  await requireAdmin();
  await db.query(`DELETE FROM lms_courses WHERE id = $1`, [id]);
  REVALIDATE_PATHS.forEach((p) => revalidatePath(p));
}
