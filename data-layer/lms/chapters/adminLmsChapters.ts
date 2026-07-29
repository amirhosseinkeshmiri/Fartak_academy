"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";
import { LmsChapter } from "@/features/lms/chapters/types/chapter";
import { isCanonicalUuid } from "@/lib/lmsCommunication";
import {
  validateRequiredText,
  type AdminMutationResult,
} from "@/lib/adminMutation";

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

export async function adminGetChaptersForCourse(
  courseId: string,
): Promise<AdminChapterRow[]> {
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
    [courseId],
  );
  return result.rows;
}

export async function adminGetChapterById(
  chapterId: string,
): Promise<AdminChapterRow | null> {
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
    [chapterId],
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
      ORDER BY ui.first_name ASC NULLS LAST`,
  );
  return result.rows;
}

// ── Mutations ─────────────────────────────────────────────────────────────────

export async function adminCreateChapter(data: {
  course_id: string;
  title: string;
  description: string;
}): Promise<AdminMutationResult<{ id: string }>> {
  await requireAdmin();
  const titleError = validateRequiredText(data.title, {
    label: "عنوان فصل",
    min: 2,
    max: 200,
  });
  if (!isCanonicalUuid(data.course_id) || titleError) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: titleError ?? "دوره انتخاب‌شده معتبر نیست.",
      fieldErrors: titleError ? { title: [titleError] } : undefined,
    };
  }

  const client = await db.connect();
  try {
    await client.query("BEGIN");
    // PostgreSQL advisory transaction locks serialize ordering writes for one
    // course without changing schema or locking unrelated courses.
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
      data.course_id,
    ]);
    const course = await client.query(
      `SELECT id FROM lms_courses WHERE id = $1 FOR KEY SHARE`,
      [data.course_id],
    );
    if (!course.rows[0]) {
      await client.query("ROLLBACK");
      return {
        success: false,
        code: "NOT_FOUND",
        message: "توانای موردنظر یافت نشد.",
      };
    }
    const maxIdx = await client.query<{ max: number }>(
      `SELECT COALESCE(MAX(order_index), -1)::int AS max
         FROM lms_chapters
        WHERE course_id = $1`,
      [data.course_id],
    );
    const nextIndex = (maxIdx.rows[0]?.max ?? -1) + 1;
    const result = await client.query<{ id: string }>(
      `INSERT INTO lms_chapters (course_id, title, description, order_index)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [
        data.course_id,
        data.title.trim(),
        data.description?.trim() || null,
        nextIndex,
      ],
    );
    await client.query("COMMIT");
    revalidatePath(`/admin/lms/courses/${data.course_id}/chapters`);
    return {
      success: true,
      message: "فصل با موفقیت ایجاد شد.",
      data: { id: result.rows[0].id },
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("admin_chapter_create_failed", {
      courseId: data.course_id,
      error: error instanceof Error ? error.message : "unknown",
    });
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "ایجاد فصل انجام نشد. لطفاً دوباره تلاش کنید.",
    };
  } finally {
    client.release();
  }
}

export async function adminUpdateChapter(
  chapterId: string,
  courseId: string,
  data: { title: string; description: string },
): Promise<AdminMutationResult> {
  await requireAdmin();
  const titleError = validateRequiredText(data.title, {
    label: "عنوان فصل",
    min: 2,
    max: 200,
  });
  if (!isCanonicalUuid(chapterId) || !isCanonicalUuid(courseId) || titleError) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: titleError ?? "شناسه فصل یا دوره معتبر نیست.",
      fieldErrors: titleError ? { title: [titleError] } : undefined,
    };
  }
  const updated = await db.query(
    `UPDATE lms_chapters
        SET title = $1, description = $2, updated_at = NOW()
      WHERE id = $3 AND course_id = $4`,
    [data.title.trim(), data.description?.trim() || null, chapterId, courseId],
  );
  if (updated.rowCount === 0) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "فصل موردنظر در این دوره یافت نشد.",
    };
  }
  revalidatePath(`/admin/lms/courses/${courseId}/chapters`);
  return { success: true, message: "فصل با موفقیت ویرایش شد." };
}

export async function adminDeleteChapter(
  chapterId: string,
  courseId: string,
): Promise<AdminMutationResult> {
  await requireAdmin();
  if (!isCanonicalUuid(chapterId) || !isCanonicalUuid(courseId)) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "شناسه فصل یا دوره معتبر نیست.",
    };
  }
  try {
    const deleted = await db.query(
      `DELETE FROM lms_chapters WHERE id = $1 AND course_id = $2 RETURNING id`,
      [chapterId, courseId],
    );
    if (!deleted.rows[0]) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "فصل موردنظر یافت نشد.",
      };
    }
    revalidatePath(`/admin/lms/courses/${courseId}/chapters`);
    return { success: true, message: "فصل با موفقیت حذف شد." };
  } catch (error) {
    console.error("admin_chapter_delete_failed", {
      chapterId,
      error: error instanceof Error ? error.message : "unknown",
    });
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "حذف فصل انجام نشد. لطفاً دوباره تلاش کنید.",
    };
  }
}

export async function adminDeleteChapterAction(
  chapterId: string,
  courseId: string,
  _previousState: AdminMutationResult,
  _formData: FormData,
): Promise<AdminMutationResult> {
  void _previousState;
  void _formData;
  return adminDeleteChapter(chapterId, courseId);
}

// Swap order_index between two adjacent chapters.
export async function adminMoveChapter(
  chapterId: string,
  direction: "up" | "down",
  courseId: string,
): Promise<AdminMutationResult> {
  await requireAdmin();
  if (
    !isCanonicalUuid(chapterId) ||
    !isCanonicalUuid(courseId) ||
    !["up", "down"].includes(direction)
  ) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "درخواست جابه‌جایی فصل معتبر نیست.",
    };
  }
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
      courseId,
    ]);
    const current = await client.query<{ order_index: number }>(
      `SELECT order_index
         FROM lms_chapters
        WHERE id = $1 AND course_id = $2
        FOR UPDATE`,
      [chapterId, courseId],
    );
    if (!current.rows[0]) {
      await client.query("ROLLBACK");
      return {
        success: false,
        code: "NOT_FOUND",
        message: "فصل موردنظر در این دوره یافت نشد.",
      };
    }
    const currentIdx = current.rows[0].order_index;
    const neighbor = await client.query<{ id: string; order_index: number }>(
      `SELECT id, order_index FROM lms_chapters
        WHERE course_id = $1
          AND order_index ${direction === "up" ? "<" : ">"} $2
        ORDER BY order_index ${direction === "up" ? "DESC" : "ASC"}
        LIMIT 1
        FOR UPDATE`,
      [courseId, currentIdx],
    );
    if (!neighbor.rows[0]) {
      await client.query("COMMIT");
      return {
        success: true,
        code: "NO_CHANGE",
        message: "فصل در همین ابتدا یا انتهای فهرست قرار دارد.",
      };
    }
    const { id: neighborId, order_index: neighborIdx } = neighbor.rows[0];
    await client.query(
      `UPDATE lms_chapters SET order_index = CASE
         WHEN id = $1 THEN $2
         WHEN id = $3 THEN $4
       END
       WHERE id IN ($1, $3)`,
      [chapterId, neighborIdx, neighborId, currentIdx],
    );
    await client.query("COMMIT");
    revalidatePath(`/admin/lms/courses/${courseId}/chapters`);
    return { success: true, message: "ترتیب فصل‌ها به‌روزرسانی شد." };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("admin_chapter_move_failed", {
      chapterId,
      courseId,
      error: error instanceof Error ? error.message : "unknown",
    });
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "جابه‌جایی فصل انجام نشد.",
    };
  } finally {
    client.release();
  }
}

export async function adminMoveChapterAction(
  chapterId: string,
  direction: "up" | "down",
  courseId: string,
  _formData: FormData,
): Promise<void> {
  void _formData;
  await adminMoveChapter(chapterId, direction, courseId);
}
