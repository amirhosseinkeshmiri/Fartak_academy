"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/utils/authGuard";
import { db } from "@/utils/db";
import { isCanonicalUuid } from "@/lib/lmsCommunication";
import type { AdminMutationResult } from "@/lib/adminMutation";

export type ChapterTeacherRow = {
  chapter_id: string;
  chapter_title: string;
  order_index: number;
  assignment_id: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  teacher_phone: string | null;
};

export type ChapterTeacherCandidate = {
  id: string;
  name: string;
  phone: string;
};

export async function adminGetChapterTeacherRows(
  commerceCourseId: string,
  lmsCourseId: string,
): Promise<ChapterTeacherRow[]> {
  await requireAdmin();
  if (!isCanonicalUuid(commerceCourseId) || !isCanonicalUuid(lmsCourseId)) {
    return [];
  }
  const result = await db.query<ChapterTeacherRow>(
    `SELECT
       chapter.id AS chapter_id,
       chapter.title AS chapter_title,
       chapter.order_index,
       assignment.id AS assignment_id,
       assignment.teacher_id,
       teacher.phone AS teacher_phone,
       CASE WHEN teacher.id IS NULL THEN NULL ELSE
         COALESCE(
           NULLIF(TRIM(COALESCE(info.first_name, '') || ' ' || COALESCE(info.last_name, '')), ''),
           teacher.phone
         )
       END AS teacher_name
     FROM lms_courses course
     JOIN lms_chapters chapter ON chapter.course_id = course.id
     LEFT JOIN lms_teacher_chapter_assignments assignment
       ON assignment.chapter_id = chapter.id
     LEFT JOIN users teacher ON teacher.id = assignment.teacher_id::uuid
     LEFT JOIN users_info info ON info.user_id = teacher.id
     WHERE course.id = $1
       AND course.commerce_course_id = $2
     ORDER BY chapter.order_index, chapter.created_at`,
    [lmsCourseId, commerceCourseId],
  );
  return result.rows;
}

export async function adminSearchChapterTeachers(
  search: string,
): Promise<ChapterTeacherCandidate[]> {
  await requireAdmin();
  const normalized = search.trim().slice(0, 80);
  const searchParam = normalized ? `%${normalized}%` : null;
  const result = await db.query<ChapterTeacherCandidate>(
    `SELECT
       users.id,
       COALESCE(
         NULLIF(TRIM(COALESCE(info.first_name, '') || ' ' || COALESCE(info.last_name, '')), ''),
         users.phone
       ) AS name,
       users.phone
     FROM users
     LEFT JOIN users_info info ON info.user_id = users.id
     WHERE users.role = 'teacher'
       AND (
         $1::text IS NULL
         OR users.phone ILIKE $1
         OR info.first_name ILIKE $1
         OR info.last_name ILIKE $1
         OR info.email ILIKE $1
       )
     ORDER BY info.first_name ASC NULLS LAST, users.phone
     LIMIT 25`,
    [searchParam],
  );
  return result.rows;
}

function revalidateOwnershipPaths(
  commerceCourseId: string,
  lmsCourseId: string,
) {
  revalidatePath(`/admin/courses/${commerceCourseId}/team`);
  revalidatePath(`/admin/lms/courses/${lmsCourseId}/chapters`);
  revalidatePath("/lms/teacher");
  revalidatePath("/lms/teacher/chapters");
}

export async function adminAssignChapterTeacher(input: {
  commerceCourseId: string;
  lmsCourseId: string;
  chapterId: string;
  teacherId: string;
}): Promise<AdminMutationResult> {
  const admin = await requireAdmin();
  if (
    !Object.values(input).every(
      (value) => typeof value === "string" && isCanonicalUuid(value),
    )
  ) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "دوره، فصل یا مدرس انتخاب‌شده معتبر نیست.",
    };
  }

  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const ancestry = await client.query(
      `SELECT chapter.id
         FROM courses commerce
         JOIN lms_courses course ON course.commerce_course_id = commerce.id
         JOIN lms_chapters chapter ON chapter.course_id = course.id
        WHERE commerce.id = $1
          AND course.id = $2
          AND chapter.id = $3
        FOR KEY SHARE`,
      [input.commerceCourseId, input.lmsCourseId, input.chapterId],
    );
    if (!ancestry.rows[0]) {
      await client.query("ROLLBACK");
      return {
        success: false,
        code: "NOT_FOUND",
        message: "فصل موردنظر در این فضای دوره یافت نشد.",
      };
    }
    const teacher = await client.query(
      `SELECT id FROM users WHERE id = $1 AND role = 'teacher' FOR KEY SHARE`,
      [input.teacherId],
    );
    if (!teacher.rows[0]) {
      await client.query("ROLLBACK");
      return {
        success: false,
        code: "CONFLICT",
        message: "کاربر انتخاب‌شده مدرس فعال نیست.",
      };
    }
    const changed = await client.query(
      `INSERT INTO lms_teacher_chapter_assignments
         (teacher_id, chapter_id, assigned_by)
       VALUES ($1, $2, $3)
       ON CONFLICT (chapter_id) DO UPDATE
         SET teacher_id = EXCLUDED.teacher_id,
             assigned_by = EXCLUDED.assigned_by,
             assigned_at = NOW()
       RETURNING id`,
      [input.teacherId, input.chapterId, admin.user_id],
    );
    if (changed.rowCount !== 1) throw new Error("assignment_row_count");
    await client.query("COMMIT");
    revalidateOwnershipPaths(input.commerceCourseId, input.lmsCourseId);
    return { success: true, message: "مدرس فصل با موفقیت ثبت شد." };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("chapter_teacher_assignment_failed", {
      chapterId: input.chapterId,
      reason: error instanceof Error ? error.name : "unknown",
    });
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "ثبت مدرس فصل انجام نشد. لطفاً دوباره تلاش کنید.",
    };
  } finally {
    client.release();
  }
}

export async function adminRemoveChapterTeacher(input: {
  commerceCourseId: string;
  lmsCourseId: string;
  chapterId: string;
}): Promise<AdminMutationResult> {
  await requireAdmin();
  if (
    !Object.values(input).every(
      (value) => typeof value === "string" && isCanonicalUuid(value),
    )
  ) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "دوره یا فصل انتخاب‌شده معتبر نیست.",
    };
  }
  try {
    const removed = await db.query(
      `DELETE FROM lms_teacher_chapter_assignments assignment
        USING lms_chapters chapter, lms_courses course
        WHERE assignment.chapter_id = chapter.id
          AND chapter.course_id = course.id
          AND assignment.chapter_id = $1
          AND course.id = $2
          AND course.commerce_course_id = $3
        RETURNING assignment.id`,
      [input.chapterId, input.lmsCourseId, input.commerceCourseId],
    );
    if (removed.rowCount !== 1) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "تخصیص مدرس برای این فصل یافت نشد.",
      };
    }
    revalidateOwnershipPaths(input.commerceCourseId, input.lmsCourseId);
    return { success: true, message: "مدرس فصل حذف شد." };
  } catch (error) {
    console.error("chapter_teacher_removal_failed", {
      chapterId: input.chapterId,
      reason: error instanceof Error ? error.name : "unknown",
    });
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "حذف مدرس فصل انجام نشد.",
    };
  }
}
