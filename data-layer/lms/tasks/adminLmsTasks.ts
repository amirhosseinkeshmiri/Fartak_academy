"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";
import type { LmsTask } from "./getTasksForChapter";
import { isCanonicalUuid } from "@/lib/lmsCommunication";
import {
  isPositiveInteger,
  validateRequiredText,
  type AdminMutationResult,
} from "@/lib/adminMutation";

export async function adminCreateTask(data: {
  chapterId: string;
  title: string;
  description?: string | null;
  dueDate?: string | null;
  maxScore?: number;
}): Promise<AdminMutationResult<{ id: string }>> {
  await requireAdmin();
  const titleError = validateRequiredText(data.title, {
    label: "عنوان تکلیف",
    min: 2,
    max: 200,
  });
  const maxScore = data.maxScore ?? 100;
  if (!isCanonicalUuid(data.chapterId) || titleError || !isPositiveInteger(maxScore)) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message:
        titleError ??
        (!isCanonicalUuid(data.chapterId)
          ? "فصل انتخاب‌شده معتبر نیست."
          : "نمره کامل باید یک عدد صحیح مثبت باشد."),
      fieldErrors: titleError ? { title: [titleError] } : undefined,
    };
  }
  const chapter = await db.query(
    `SELECT id FROM lms_chapters WHERE id = $1`,
    [data.chapterId],
  );
  if (!chapter.rows[0]) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "فصل موردنظر یافت نشد.",
    };
  }
  const r = await db.query<{ id: string }>(
    `INSERT INTO lms_tasks (chapter_id, title, description, due_date, max_score)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [
      data.chapterId,
      data.title.trim(),
      data.description?.trim() || null,
      data.dueDate || null,
      maxScore,
    ]
  );
  revalidatePath(`/admin/lms`);
  return {
    success: true,
    message: "تکلیف با موفقیت ایجاد شد.",
    data: { id: r.rows[0].id },
  };
}

export async function adminUpdateTask(
  taskId: string,
  data: { title?: string; description?: string | null; dueDate?: string | null; maxScore?: number }
): Promise<AdminMutationResult> {
  await requireAdmin();
  const titleError =
    data.title === undefined
      ? null
      : validateRequiredText(data.title, {
          label: "عنوان تکلیف",
          min: 2,
          max: 200,
        });
  if (
    !isCanonicalUuid(taskId) ||
    titleError ||
    (data.maxScore !== undefined && !isPositiveInteger(data.maxScore))
  ) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: titleError ?? "اطلاعات تکلیف معتبر نیست.",
      fieldErrors: titleError ? { title: [titleError] } : undefined,
    };
  }
  const updated = await db.query(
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
  if (updated.rowCount === 0) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "تکلیف موردنظر یافت نشد.",
    };
  }
  revalidatePath(`/admin/lms`);
  return { success: true, message: "تکلیف با موفقیت ویرایش شد." };
}

export async function adminDeleteTask(
  taskId: string,
): Promise<AdminMutationResult> {
  await requireAdmin();
  if (!isCanonicalUuid(taskId)) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "شناسه تکلیف معتبر نیست.",
    };
  }
  try {
    const deleted = await db.query(
      `DELETE FROM lms_tasks WHERE id = $1 RETURNING id`,
      [taskId],
    );
    if (!deleted.rows[0]) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "تکلیف موردنظر یافت نشد.",
      };
    }
    revalidatePath(`/admin/lms`);
    return { success: true, message: "تکلیف با موفقیت حذف شد." };
  } catch (error) {
    console.error(
      "admin_task_delete_failed",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "حذف تکلیف انجام نشد.",
    };
  }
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
