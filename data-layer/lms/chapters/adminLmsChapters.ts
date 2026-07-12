"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";
import { LmsChapter } from "@/features/lms/chapters/types/chapter";

export type AdminChapterRow = LmsChapter & {
  teacher_id: string | null;
  teacher_name: string | null;
  teacher_phone: string | null;
  file_count: number;
};

export type TeacherOption = {
  id: string;
  phone: string;
  first_name: string | null;
  last_name: string | null;
};

// ── Queries ───────────────────────────────────────────────────────────────────

export async function adminGetChaptersForCourse(courseId: string): Promise<AdminChapterRow[]> {
  await requireAdmin();
  const result = await db.query<AdminChapterRow>(
    `SELECT c.id, c.course_id, c.title, c.description, c.order_index,
            c.created_at, c.updated_at,
            tca.teacher_id,
            COALESCE(ui.first_name || ' ' || ui.last_name, u.phone) AS teacher_name,
            u.phone AS teacher_phone,
            (SELECT COUNT(*)::int FROM lms_chapter_files f WHERE f.chapter_id = c.id) AS file_count
       FROM lms_chapters c
  LEFT JOIN lms_teacher_chapter_assignments tca ON tca.chapter_id = c.id
  LEFT JOIN users       u  ON u.id = tca.teacher_id::uuid
  LEFT JOIN users_info  ui ON ui.user_id = tca.teacher_id::uuid
      WHERE c.course_id = $1
      ORDER BY c.order_index ASC, c.created_at ASC`,
    [courseId]
  );
  return result.rows;
}

export async function adminGetChapterById(chapterId: string): Promise<AdminChapterRow | null> {
  await requireAdmin();
  const result = await db.query<AdminChapterRow>(
    `SELECT c.id, c.course_id, c.title, c.description, c.order_index,
            c.created_at, c.updated_at,
            tca.teacher_id,
            COALESCE(ui.first_name || ' ' || ui.last_name, u.phone) AS teacher_name,
            u.phone AS teacher_phone,
            (SELECT COUNT(*)::int FROM lms_chapter_files f WHERE f.chapter_id = c.id) AS file_count
       FROM lms_chapters c
  LEFT JOIN lms_teacher_chapter_assignments tca ON tca.chapter_id = c.id
  LEFT JOIN users       u  ON u.id = tca.teacher_id::uuid
  LEFT JOIN users_info  ui ON ui.user_id = tca.teacher_id::uuid
      WHERE c.id = $1`,
    [chapterId]
  );
  return result.rows[0] ?? null;
}

export async function adminGetTeacherOptions(): Promise<TeacherOption[]> {
  await requireAdmin();
  const result = await db.query<TeacherOption>(
    `SELECT u.id, u.phone, ui.first_name, ui.last_name
       FROM users u
  LEFT JOIN users_info ui ON ui.user_id = u.id
      WHERE u.role = 'teacher'
      ORDER BY ui.first_name ASC NULLS LAST`
  );
  return result.rows;
}

// ── Mutations ─────────────────────────────────────────────────────────────────

export async function adminCreateChapter(data: {
  course_id: string;
  title: string;
  description: string;
}): Promise<string> {
  await requireAdmin();

  // Place new chapter after existing ones.
  const maxIdx = await db.query<{ max: number }>(
    `SELECT COALESCE(MAX(order_index), -1) AS max FROM lms_chapters WHERE course_id = $1`,
    [data.course_id]
  );
  const nextIndex = (maxIdx.rows[0]?.max ?? -1) + 1;

  const result = await db.query<{ id: string }>(
    `INSERT INTO lms_chapters (course_id, title, description, order_index)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [data.course_id, data.title.trim(), data.description?.trim() || null, nextIndex]
  );
  revalidatePath(`/admin/lms/courses/${data.course_id}/chapters`);
  return result.rows[0].id;
}

export async function adminUpdateChapter(
  chapterId: string,
  courseId: string,
  data: { title: string; description: string }
): Promise<void> {
  await requireAdmin();
  await db.query(
    `UPDATE lms_chapters
        SET title = $1, description = $2, updated_at = NOW()
      WHERE id = $3`,
    [data.title.trim(), data.description?.trim() || null, chapterId]
  );
  revalidatePath(`/admin/lms/courses/${courseId}/chapters`);
}

export async function adminDeleteChapter(chapterId: string, courseId: string): Promise<void> {
  await requireAdmin();
  await db.query(`DELETE FROM lms_chapters WHERE id = $1`, [chapterId]);
  revalidatePath(`/admin/lms/courses/${courseId}/chapters`);
}

// Swap order_index between two adjacent chapters.
export async function adminMoveChapter(
  chapterId: string,
  direction: "up" | "down",
  courseId: string
): Promise<void> {
  await requireAdmin();

  const current = await db.query<{ order_index: number }>(
    `SELECT order_index FROM lms_chapters WHERE id = $1`,
    [chapterId]
  );
  if (!current.rows[0]) return;
  const currentIdx = current.rows[0].order_index;

  const neighbor = await db.query<{ id: string; order_index: number }>(
    `SELECT id, order_index FROM lms_chapters
      WHERE course_id = $1
        AND order_index ${direction === "up" ? "<" : ">"} $2
      ORDER BY order_index ${direction === "up" ? "DESC" : "ASC"}
      LIMIT 1`,
    [courseId, currentIdx]
  );
  if (!neighbor.rows[0]) return;

  const { id: neighborId, order_index: neighborIdx } = neighbor.rows[0];

  await db.query(
    `UPDATE lms_chapters SET order_index = CASE
       WHEN id = $1 THEN $2
       WHEN id = $3 THEN $4
     END
     WHERE id IN ($1, $3)`,
    [chapterId, neighborIdx, neighborId, currentIdx]
  );
  revalidatePath(`/admin/lms/courses/${courseId}/chapters`);
}
