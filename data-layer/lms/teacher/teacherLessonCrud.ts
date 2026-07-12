"use server";

import { db } from "@/utils/db";
import { assertTeacherForChapter } from "@/utils/lmsRbac";
import { revalidatePath } from "next/cache";

export async function teacherCreateLesson(
  chapterId: string,
  data: { title: string; content?: string | null; durationMin?: number | null }
): Promise<string> {
  await assertTeacherForChapter(chapterId);

  const orderRow = await db.query<{ max: number | null }>(
    `SELECT MAX(order_index) AS max FROM lms_lessons WHERE chapter_id = $1`,
    [chapterId]
  );
  const nextOrder = (orderRow.rows[0].max ?? 0) + 1;

  const r = await db.query<{ id: string }>(
    `INSERT INTO lms_lessons (chapter_id, title, content, order_index, duration_min)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [chapterId, data.title.trim(), data.content?.trim() || null, nextOrder, data.durationMin ?? null]
  );
  revalidatePath(`/lms/teacher/chapters/${chapterId}`);
  return r.rows[0].id;
}

export async function teacherUpdateLesson(
  lessonId: string,
  chapterId: string,
  data: { title?: string; content?: string | null; durationMin?: number | null }
): Promise<void> {
  await assertTeacherForChapter(chapterId);
  await db.query(
    `UPDATE lms_lessons
        SET title       = COALESCE($3, title),
            content     = $4,
            duration_min = $5,
            updated_at  = NOW()
      WHERE id = $1 AND chapter_id = $2`,
    [lessonId, chapterId, data.title?.trim() || null, data.content?.trim() || null, data.durationMin ?? null]
  );
  revalidatePath(`/lms/teacher/chapters/${chapterId}`);
}

export async function teacherDeleteLesson(lessonId: string, chapterId: string): Promise<void> {
  await assertTeacherForChapter(chapterId);
  await db.query(
    `DELETE FROM lms_lessons WHERE id = $1 AND chapter_id = $2`,
    [lessonId, chapterId]
  );
  revalidatePath(`/lms/teacher/chapters/${chapterId}`);
}
