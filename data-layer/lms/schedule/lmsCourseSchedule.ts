import "server-only";

import type { PoolClient } from "pg";
import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { assertStudentCourseAccess } from "@/utils/lmsRbac";
import { isCanonicalUuid } from "@/lib/lmsCommunication";
import {
  tehranLocalDateTimeToIso,
  scheduleTimestampToIso,
} from "@/lib/lmsScheduleTime";
import type { AdminMutationResult } from "@/lib/adminMutation";
import type {
  AdminLmsScheduleItem,
  CreateLmsScheduleItemInput,
  LmsScheduleDbRow,
  RescheduleLmsScheduleItemInput,
  StudentLmsScheduleItem,
  UpdateLmsScheduleItemInput,
} from "@/features/lms/schedule/types";
import {
  validateLmsScheduleInput,
  type ValidatedLmsScheduleInput,
} from "./validation";

const ADMIN_SCHEDULE_SELECT = `
  SELECT
    item.id,
    item.course_id,
    item.chapter_id,
    item.teacher_id,
    item.title,
    item.description,
    item.starts_at,
    item.ends_at,
    item.delivery_type,
    item.location,
    item.meeting_url,
    item.status,
    item.sort_order,
    item.rescheduled_from,
    item.created_at,
    item.updated_at,
    chapter.title AS chapter_title,
    CASE
      WHEN teacher.id IS NULL THEN NULL
      ELSE COALESCE(
        NULLIF(
          TRIM(
            COALESCE(teacher_info.first_name, '') || ' ' ||
            COALESCE(teacher_info.last_name, '')
          ),
          ''
        ),
        teacher.phone
      )
    END AS teacher_name
  FROM lms_course_schedule_items item
  LEFT JOIN lms_chapters chapter ON chapter.id = item.chapter_id
  LEFT JOIN users teacher ON teacher.id = item.teacher_id
  LEFT JOIN users_info teacher_info ON teacher_info.user_id = teacher.id
`;

function adminItem(row: LmsScheduleDbRow): AdminLmsScheduleItem {
  return {
    id: row.id,
    courseId: row.course_id,
    chapterId: row.chapter_id,
    chapterTitle: row.chapter_title ?? null,
    teacherId: row.teacher_id,
    teacherName: row.teacher_name ?? null,
    title: row.title,
    description: row.description,
    startsAt: scheduleTimestampToIso(row.starts_at),
    endsAt: scheduleTimestampToIso(row.ends_at),
    deliveryType: row.delivery_type,
    location: row.location,
    meetingUrl: row.meeting_url ?? null,
    status: row.status,
    sortOrder: row.sort_order,
    rescheduledFrom: row.rescheduled_from
      ? scheduleTimestampToIso(row.rescheduled_from)
      : null,
    createdAt: scheduleTimestampToIso(row.created_at),
    updatedAt: scheduleTimestampToIso(row.updated_at),
  };
}

function studentItem(row: LmsScheduleDbRow): StudentLmsScheduleItem {
  if (row.status === "draft") {
    throw new Error("DRAFT_SCHEDULE_ITEM_NOT_STUDENT_VISIBLE");
  }
  return {
    id: row.id,
    chapterId: row.chapter_id,
    chapterTitle: row.chapter_title ?? null,
    teacherName: row.teacher_name ?? null,
    title: row.title,
    description: row.description,
    startsAt: scheduleTimestampToIso(row.starts_at),
    endsAt: scheduleTimestampToIso(row.ends_at),
    deliveryType: row.delivery_type,
    location: row.location,
    status: row.status,
    sortOrder: row.sort_order,
    rescheduledFrom: row.rescheduled_from
      ? scheduleTimestampToIso(row.rescheduled_from)
      : null,
  };
}

async function assertScheduleAncestry(
  client: PoolClient,
  input: Pick<
    ValidatedLmsScheduleInput,
    "courseId" | "chapterId" | "teacherId"
  >,
): Promise<AdminMutationResult | null> {
  const course = await client.query(
    `SELECT id FROM lms_courses WHERE id = $1 FOR KEY SHARE`,
    [input.courseId],
  );
  if (!course.rows[0]) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "دوره آموزشی موردنظر یافت نشد.",
    };
  }

  if (input.chapterId) {
    const chapter = await client.query(
      `SELECT id
         FROM lms_chapters
        WHERE id = $1 AND course_id = $2
        FOR KEY SHARE`,
      [input.chapterId, input.courseId],
    );
    if (!chapter.rows[0]) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "فصل موردنظر در این دوره یافت نشد.",
      };
    }
  }

  if (input.teacherId) {
    const teacher = input.chapterId
      ? await client.query(
          `SELECT teacher.id
             FROM users teacher
             JOIN lms_teacher_chapter_assignments assignment
               ON assignment.teacher_id = teacher.id
            WHERE teacher.id = $1
              AND teacher.role = 'teacher'
              AND assignment.chapter_id = $2
            FOR KEY SHARE OF teacher`,
          [input.teacherId, input.chapterId],
        )
      : await client.query(
          `SELECT teacher.id
             FROM users teacher
            WHERE teacher.id = $1
              AND teacher.role = 'teacher'
              AND EXISTS (
                SELECT 1
                  FROM lms_teacher_chapter_assignments assignment
                  JOIN lms_chapters chapter
                    ON chapter.id = assignment.chapter_id
                 WHERE assignment.teacher_id = teacher.id
                   AND chapter.course_id = $2
              )
            FOR KEY SHARE OF teacher`,
          [input.teacherId, input.courseId],
        );
    if (!teacher.rows[0]) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "مدرس انتخاب‌شده برای این دوره یا فصل معتبر نیست.",
      };
    }
  }

  return null;
}

function invalidIdentifiers(
  ...values: Array<string | null | undefined>
): boolean {
  return values.some(
    (value) => value !== null && value !== undefined && !isCanonicalUuid(value),
  );
}

function validationFailure(
  message: string,
  fieldErrors?: Record<string, string[]>,
): AdminMutationResult {
  return {
    success: false,
    code: "VALIDATION_ERROR",
    message,
    fieldErrors,
  };
}

export async function getAdminCourseSchedule(
  courseId: string,
): Promise<AdminLmsScheduleItem[]> {
  await requireAdmin();
  if (!isCanonicalUuid(courseId)) return [];
  const result = await db.query<LmsScheduleDbRow>(
    `${ADMIN_SCHEDULE_SELECT}
     WHERE item.course_id = $1
     ORDER BY item.starts_at, item.sort_order, item.created_at`,
    [courseId],
  );
  return result.rows.map(adminItem);
}

export async function getScheduleItemById(
  courseId: string,
  scheduleItemId: string,
): Promise<AdminLmsScheduleItem | null> {
  await requireAdmin();
  if (invalidIdentifiers(courseId, scheduleItemId)) return null;
  const result = await db.query<LmsScheduleDbRow>(
    `${ADMIN_SCHEDULE_SELECT}
     WHERE item.id = $1 AND item.course_id = $2
     LIMIT 1`,
    [scheduleItemId, courseId],
  );
  return result.rows[0] ? adminItem(result.rows[0]) : null;
}

async function assertExactStudentScheduleAccess(
  courseId: string,
  userId: string,
): Promise<void> {
  const access = await assertStudentCourseAccess(courseId);
  if (access.session.user_id !== userId) {
    throw new Error("SCHEDULE_NOT_FOUND_OR_FORBIDDEN");
  }
}

export async function getStudentCourseSchedule(
  courseId: string,
  userId: string,
): Promise<StudentLmsScheduleItem[]> {
  if (invalidIdentifiers(courseId, userId)) {
    throw new Error("SCHEDULE_NOT_FOUND_OR_FORBIDDEN");
  }
  await assertExactStudentScheduleAccess(courseId, userId);
  const result = await db.query<LmsScheduleDbRow>(
    `SELECT
       item.id, item.course_id, item.chapter_id, item.teacher_id,
       item.title, item.description, item.starts_at, item.ends_at,
       item.delivery_type, item.location, item.status, item.sort_order,
       item.rescheduled_from, item.created_at, item.updated_at,
       chapter.title AS chapter_title,
       CASE
         WHEN teacher.id IS NULL THEN NULL
         ELSE COALESCE(
           NULLIF(
             TRIM(
               COALESCE(teacher_info.first_name, '') || ' ' ||
               COALESCE(teacher_info.last_name, '')
             ),
             ''
           ),
           teacher.phone
         )
       END AS teacher_name
     FROM lms_course_schedule_items item
     LEFT JOIN lms_chapters chapter ON chapter.id = item.chapter_id
     LEFT JOIN users teacher ON teacher.id = item.teacher_id
     LEFT JOIN users_info teacher_info ON teacher_info.user_id = teacher.id
     WHERE item.course_id = $1
       AND item.status IN ('scheduled', 'completed', 'cancelled', 'rescheduled')
     ORDER BY item.starts_at, item.sort_order, item.created_at`,
    [courseId],
  );
  return result.rows.map(studentItem);
}

export async function getNextStudentCourseSession(
  courseId: string,
  userId: string,
): Promise<StudentLmsScheduleItem | null> {
  if (invalidIdentifiers(courseId, userId)) {
    throw new Error("SCHEDULE_NOT_FOUND_OR_FORBIDDEN");
  }
  await assertExactStudentScheduleAccess(courseId, userId);
  const result = await db.query<LmsScheduleDbRow>(
    `SELECT
       item.id, item.course_id, item.chapter_id, item.teacher_id,
       item.title, item.description, item.starts_at, item.ends_at,
       item.delivery_type, item.location, item.status, item.sort_order,
       item.rescheduled_from, item.created_at, item.updated_at,
       chapter.title AS chapter_title,
       CASE
         WHEN teacher.id IS NULL THEN NULL
         ELSE COALESCE(
           NULLIF(
             TRIM(
               COALESCE(teacher_info.first_name, '') || ' ' ||
               COALESCE(teacher_info.last_name, '')
             ),
             ''
           ),
           teacher.phone
         )
       END AS teacher_name
     FROM lms_course_schedule_items item
     LEFT JOIN lms_chapters chapter ON chapter.id = item.chapter_id
     LEFT JOIN users teacher ON teacher.id = item.teacher_id
     LEFT JOIN users_info teacher_info ON teacher_info.user_id = teacher.id
     WHERE item.course_id = $1
       AND item.status IN ('scheduled', 'rescheduled')
       AND item.starts_at > NOW()
     ORDER BY item.starts_at, item.sort_order, item.created_at
     LIMIT 1`,
    [courseId],
  );
  return result.rows[0] ? studentItem(result.rows[0]) : null;
}

export async function createCourseScheduleItem(
  input: CreateLmsScheduleItemInput,
): Promise<AdminMutationResult<{ item: AdminLmsScheduleItem }>> {
  await requireAdmin();
  if (invalidIdentifiers(input.courseId, input.chapterId, input.teacherId)) {
    return validationFailure("شناسه دوره، فصل یا مدرس معتبر نیست.");
  }
  const validation = validateLmsScheduleInput(input);
  if (!validation.success) {
    return validationFailure(validation.message, validation.fieldErrors);
  }

  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const ancestryError = await assertScheduleAncestry(client, validation.data);
    if (ancestryError) {
      await client.query("ROLLBACK");
      return ancestryError;
    }
    const inserted = await client.query<LmsScheduleDbRow>(
      `INSERT INTO lms_course_schedule_items (
         course_id, chapter_id, teacher_id, title, description,
         starts_at, ends_at, delivery_type, location, meeting_url,
         status, sort_order
       )
       VALUES ($1, $2, $3, $4, $5, $6::timestamptz, $7::timestamptz,
               $8, $9, $10, $11, $12)
       RETURNING *`,
      [
        validation.data.courseId,
        validation.data.chapterId,
        validation.data.teacherId,
        validation.data.title,
        validation.data.description,
        validation.data.startsAt,
        validation.data.endsAt,
        validation.data.deliveryType,
        validation.data.location,
        validation.data.meetingUrl,
        validation.data.status,
        validation.data.sortOrder,
      ],
    );
    await client.query("COMMIT");
    return {
      success: true,
      message: "جلسه برنامه برگزاری ایجاد شد.",
      data: { item: adminItem(inserted.rows[0]) },
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("lms_schedule_create_failed", {
      reason: error instanceof Error ? error.name : "unknown",
    });
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "ایجاد جلسه برنامه برگزاری انجام نشد.",
    };
  } finally {
    client.release();
  }
}

export async function updateCourseScheduleItem(
  input: UpdateLmsScheduleItemInput,
): Promise<AdminMutationResult<{ item: AdminLmsScheduleItem }>> {
  await requireAdmin();
  if (
    invalidIdentifiers(
      input.courseId,
      input.scheduleItemId,
      input.chapterId,
      input.teacherId,
    )
  ) {
    return validationFailure("شناسه جلسه، دوره، فصل یا مدرس معتبر نیست.");
  }
  const validation = validateLmsScheduleInput(input);
  if (!validation.success) {
    return validationFailure(validation.message, validation.fieldErrors);
  }

  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query(
      `SELECT id
         FROM lms_course_schedule_items
        WHERE id = $1 AND course_id = $2
        FOR UPDATE`,
      [input.scheduleItemId, input.courseId],
    );
    if (!current.rows[0]) {
      await client.query("ROLLBACK");
      return {
        success: false,
        code: "NOT_FOUND",
        message: "جلسه موردنظر در این دوره یافت نشد.",
      };
    }
    const ancestryError = await assertScheduleAncestry(client, validation.data);
    if (ancestryError) {
      await client.query("ROLLBACK");
      return ancestryError;
    }
    const updated = await client.query<LmsScheduleDbRow>(
      `UPDATE lms_course_schedule_items
          SET chapter_id = $3,
              teacher_id = $4,
              title = $5,
              description = $6,
              starts_at = $7::timestamptz,
              ends_at = $8::timestamptz,
              delivery_type = $9,
              location = $10,
              meeting_url = $11,
              status = $12,
              sort_order = $13,
              updated_at = NOW()
        WHERE id = $1 AND course_id = $2
        RETURNING *`,
      [
        input.scheduleItemId,
        input.courseId,
        validation.data.chapterId,
        validation.data.teacherId,
        validation.data.title,
        validation.data.description,
        validation.data.startsAt,
        validation.data.endsAt,
        validation.data.deliveryType,
        validation.data.location,
        validation.data.meetingUrl,
        validation.data.status,
        validation.data.sortOrder,
      ],
    );
    if (updated.rowCount !== 1) throw new Error("SCHEDULE_UPDATE_ROW_COUNT");
    await client.query("COMMIT");
    return {
      success: true,
      message: "جلسه برنامه برگزاری ویرایش شد.",
      data: { item: adminItem(updated.rows[0]) },
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("lms_schedule_update_failed", {
      reason: error instanceof Error ? error.name : "unknown",
    });
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "ویرایش جلسه برنامه برگزاری انجام نشد.",
    };
  } finally {
    client.release();
  }
}

export async function cancelCourseScheduleItem(
  courseId: string,
  scheduleItemId: string,
): Promise<AdminMutationResult> {
  await requireAdmin();
  if (invalidIdentifiers(courseId, scheduleItemId)) {
    return validationFailure("شناسه دوره یا جلسه معتبر نیست.");
  }
  const updated = await db.query(
    `UPDATE lms_course_schedule_items
        SET status = 'cancelled', updated_at = NOW()
      WHERE id = $1 AND course_id = $2
      RETURNING id`,
    [scheduleItemId, courseId],
  );
  if (updated.rowCount !== 1) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "جلسه موردنظر در این دوره یافت نشد.",
    };
  }
  return { success: true, message: "جلسه لغو شد." };
}

export async function rescheduleCourseScheduleItem(
  input: RescheduleLmsScheduleItemInput,
): Promise<AdminMutationResult> {
  await requireAdmin();
  if (invalidIdentifiers(input.courseId, input.scheduleItemId)) {
    return validationFailure("شناسه دوره یا جلسه معتبر نیست.");
  }
  const startsAt = tehranLocalDateTimeToIso(input.startsAtLocal);
  const endsAt = tehranLocalDateTimeToIso(input.endsAtLocal);
  if (!startsAt || !endsAt || Date.parse(endsAt) <= Date.parse(startsAt)) {
    return validationFailure("زمان جدید جلسه معتبر نیست.");
  }
  const updated = await db.query(
    `UPDATE lms_course_schedule_items
        SET rescheduled_from = starts_at,
            starts_at = $3::timestamptz,
            ends_at = $4::timestamptz,
            status = 'rescheduled',
            updated_at = NOW()
      WHERE id = $1
        AND course_id = $2
        AND status IN ('scheduled', 'rescheduled')
      RETURNING id`,
    [input.scheduleItemId, input.courseId, startsAt, endsAt],
  );
  if (updated.rowCount !== 1) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "جلسه قابل‌زمان‌بندی مجدد در این دوره یافت نشد.",
    };
  }
  return { success: true, message: "زمان جلسه تغییر کرد." };
}

export async function deleteDraftScheduleItem(
  courseId: string,
  scheduleItemId: string,
): Promise<AdminMutationResult> {
  await requireAdmin();
  if (invalidIdentifiers(courseId, scheduleItemId)) {
    return validationFailure("شناسه دوره یا جلسه معتبر نیست.");
  }
  const deleted = await db.query(
    `DELETE FROM lms_course_schedule_items
      WHERE id = $1 AND course_id = $2 AND status = 'draft'
      RETURNING id`,
    [scheduleItemId, courseId],
  );
  if (deleted.rowCount !== 1) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "جلسه پیش‌نویس موردنظر در این دوره یافت نشد.",
    };
  }
  return { success: true, message: "جلسه پیش‌نویس حذف شد." };
}

export async function markCourseScheduleItemCompleted(
  courseId: string,
  scheduleItemId: string,
): Promise<AdminMutationResult> {
  await requireAdmin();
  if (invalidIdentifiers(courseId, scheduleItemId)) {
    return validationFailure("شناسه دوره یا جلسه معتبر نیست.");
  }
  const updated = await db.query(
    `UPDATE lms_course_schedule_items
        SET status = 'completed', updated_at = NOW()
      WHERE id = $1
        AND course_id = $2
        AND status IN ('scheduled', 'rescheduled')
      RETURNING id`,
    [scheduleItemId, courseId],
  );
  if (updated.rowCount !== 1) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "جلسه قابل‌تکمیل در این دوره یافت نشد.",
    };
  }
  return { success: true, message: "جلسه برگزارشده ثبت شد." };
}

export async function reorderCourseScheduleItems(
  courseId: string,
  orderedScheduleItemIds: readonly string[],
): Promise<AdminMutationResult> {
  await requireAdmin();
  if (
    !isCanonicalUuid(courseId) ||
    orderedScheduleItemIds.length === 0 ||
    orderedScheduleItemIds.some((id) => !isCanonicalUuid(id)) ||
    new Set(orderedScheduleItemIds).size !== orderedScheduleItemIds.length
  ) {
    return validationFailure("ترتیب ارسال‌شده معتبر نیست.");
  }

  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
      courseId,
    ]);
    const ownedItems = await client.query<{ id: string }>(
      `SELECT id
         FROM lms_course_schedule_items
        WHERE course_id = $1
          AND id = ANY($2::uuid[])
        FOR UPDATE`,
      [courseId, orderedScheduleItemIds],
    );
    if (ownedItems.rowCount !== orderedScheduleItemIds.length) {
      await client.query("ROLLBACK");
      return {
        success: false,
        code: "NOT_FOUND",
        message: "یک یا چند جلسه در این دوره یافت نشد.",
      };
    }
    const sortOrders = orderedScheduleItemIds.map((_, index) => index);
    const updated = await client.query(
      `UPDATE lms_course_schedule_items item
          SET sort_order = ordered.sort_order,
              updated_at = NOW()
         FROM UNNEST($1::uuid[], $2::int[])
           AS ordered(id, sort_order)
        WHERE item.id = ordered.id
          AND item.course_id = $3`,
      [orderedScheduleItemIds, sortOrders, courseId],
    );
    if (updated.rowCount !== orderedScheduleItemIds.length) {
      throw new Error("SCHEDULE_REORDER_ROW_COUNT");
    }
    await client.query("COMMIT");
    return { success: true, message: "ترتیب جلسات به‌روزرسانی شد." };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("lms_schedule_reorder_failed", {
      reason: error instanceof Error ? error.name : "unknown",
    });
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "به‌روزرسانی ترتیب جلسات انجام نشد.",
    };
  } finally {
    client.release();
  }
}
