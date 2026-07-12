"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";
import { courseType } from "@/features/courses/types/course";

// Returns null for empty/whitespace strings so they are stored as SQL NULL.
// Returns the trimmed string for valid values.
function nullify(value: string | null | undefined): string | null {
  if (!value || !value.trim()) return null;
  return value.trim();
}

export async function adminGetAllCourses(): Promise<courseType[]> {
  await requireAdmin();
  const result = await db.query(
    `
    SELECT
      id, title, title_en, description, teacher,
      thumbnail_url AS image, price, status, created_at,
      students, duration, href, sign_href, spot_license
    FROM courses
    ORDER BY created_at DESC
    `
  );
  return result.rows as courseType[];
}

export async function adminCreateCourse(data: {
  title: string;
  title_en: string;
  description: string;
  teacher: string;
  image: string;
  price: number;
  status: string;
  duration: number;
  href: string;
  sign_href: string;
  spot_license: string;
}) {
  await requireAdmin();
  await db.query(
    `
    INSERT INTO courses
      (title, title_en, description, teacher, thumbnail_url, price, status, duration, href, sign_href, spot_license)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
    `,
    [
      data.title,
      data.title_en,
      data.description,
      data.teacher,
      nullify(data.image),      // empty string → NULL
      data.price,
      data.status,
      data.duration,
      data.href,
      nullify(data.sign_href),  // empty string → NULL
      nullify(data.spot_license), // empty string → NULL
    ]
  );
  revalidatePath("/admin/courses");
  revalidatePath("/courses");
}

export async function adminGetCourseById(id: string): Promise<courseType | null> {
  await requireAdmin();
  const result = await db.query(
    `
    SELECT
      id, title, title_en, description, teacher,
      thumbnail_url AS image, price, status, created_at,
      students, duration, href, sign_href, spot_license
    FROM courses
    WHERE id = $1
    `,
    [id]
  );
  return (result.rows[0] as courseType) ?? null;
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
    duration: number;
    href: string;
    sign_href: string;
    spot_license: string;
  }>
) {
  await requireAdmin();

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
        ? (val.trim() || null) // empty / whitespace → SQL NULL
        : val;
    entries.push([colName, colVal]);
  }

  if (!entries.length) return;

  const fields = entries.map(([col], i) => `${col} = $${i + 2}`).join(", ");
  const values = entries.map(([, v]) => v);

  await db.query(`UPDATE courses SET ${fields} WHERE id = $1`, [id, ...values]);
  revalidatePath("/admin/courses");
  revalidatePath("/courses");
}

export async function adminDeleteCourse(id: string) {
  await requireAdmin();
  await db.query(`DELETE FROM courses WHERE id = $1`, [id]);
  revalidatePath("/admin/courses");
  revalidatePath("/courses");
}
