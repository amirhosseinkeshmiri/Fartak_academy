"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";
import type { LmsTask } from "./getTasksForChapter";

export async function adminCreateTask(data: {
  chapterId: string;
  title: string;
  description?: string | null;
  dueDate?: string | null;
  maxScore?: number;
}): Promise<string> {
  await requireAdmin();
  const r = await db.query<{ id: string }>(
    `INSERT INTO lms_tasks (chapter_id, title, description, due_date, max_score)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [
      data.chapterId,
      data.title.trim(),
      data.description?.trim() || null,
      data.dueDate || null,
      data.maxScore ?? 100,
    ]
  );
  revalidatePath(`/admin/lms`);
  return r.rows[0].id;
}

export async function adminUpdateTask(
  taskId: string,
  data: { title?: string; description?: string | null; dueDate?: string | null; maxScore?: number }
): Promise<void> {
  await requireAdmin();
  await db.query(
    `UPDATE lms_tasks
        SET title       = COALESCE($2, title),
            description = $3,
            due_date    = $4,
            max_score   = COALESCE($5, max_score),
            updated_at  = NOW()
      WHERE id = $1`,
    [
      taskId,
      data.title?.trim() || null,
      data.description?.trim() || null,
      data.dueDate || null,
      data.maxScore ?? null,
    ]
  );
  revalidatePath(`/admin/lms`);
}

export async function adminDeleteTask(taskId: string): Promise<void> {
  await requireAdmin();
  await db.query(`DELETE FROM lms_tasks WHERE id = $1`, [taskId]);
  revalidatePath(`/admin/lms`);
}

export async function adminGetTaskById(taskId: string): Promise<(LmsTask & { chapter_title: string; course_id: string }) | null> {
  await requireAdmin();
  const r = await db.query(
    `SELECT t.*, t.due_date::text AS due_date, t.created_at::text AS created_at,
            ch.title AS chapter_title, ch.course_id
       FROM lms_tasks t
       JOIN lms_chapters ch ON ch.id = t.chapter_id
      WHERE t.id = $1`,
    [taskId]
  );
  return r.rows[0] ?? null;
}
