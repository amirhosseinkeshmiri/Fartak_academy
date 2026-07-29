"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/utils/authGuard";
import { db } from "@/utils/db";
import {
  courseTeacherRoleAction,
  isCanonicalUuid,
} from "@/lib/lmsCommunication";

export type CourseTeacherAssignment = {
  id: string;
  course_id: string;
  teacher_id: string;
  assigned_at: string;
  phone: string;
  first_name: string | null;
  last_name: string | null;
  role: string;
};

export type CourseTeacherCandidate = {
  id: string;
  phone: string;
  first_name: string | null;
  last_name: string | null;
  role: string;
};

export type CourseTeacherMutationResult = {
  success: boolean;
  status: number;
  message: string;
  code?: "VALIDATION_ERROR" | "NOT_FOUND" | "CONFLICT" | "DATABASE_ERROR";
  assignment?: CourseTeacherAssignment;
  error?: {
    code:
      | "INVALID_ID"
      | "COURSE_NOT_FOUND"
      | "USER_NOT_FOUND"
      | "ROLE_CONFLICT"
      | "ASSIGNMENT_NOT_FOUND"
      | "DATABASE_ERROR";
    message: string;
  };
};

const ASSIGNMENT_SELECT = `
  SELECT
    cta.id,
    cta.course_id,
    cta.teacher_id,
    cta.assigned_at::text,
    u.phone,
    ui.first_name,
    ui.last_name,
    u.role
  FROM lms_course_teacher_assignments cta
  JOIN users u ON u.id = cta.teacher_id
  LEFT JOIN users_info ui ON ui.user_id = u.id
`;

function revalidateCourseTeacherPaths(courseId: string) {
  revalidatePath(`/admin/lms/courses/${courseId}/edit`);
  revalidatePath("/lms/mentor/chat");
  revalidatePath("/lms/teacher/chat");
}

export async function adminGetCourseTeacher(
  courseId: string,
): Promise<CourseTeacherAssignment | null> {
  await requireAdmin();
  if (!isCanonicalUuid(courseId)) return null;

  const result = await db.query<CourseTeacherAssignment>(
    `${ASSIGNMENT_SELECT}
     WHERE cta.course_id = $1
     LIMIT 1`,
    [courseId],
  );
  return result.rows[0] ?? null;
}

export async function adminGetCourseTeacherCandidates(
  search?: string,
): Promise<CourseTeacherCandidate[]> {
  await requireAdmin();
  const normalized = search?.trim();
  const searchParam = normalized ? `%${normalized}%` : null;

  const result = await db.query<CourseTeacherCandidate>(
    `SELECT u.id, u.phone, u.role, ui.first_name, ui.last_name
       FROM users u
  LEFT JOIN users_info ui ON ui.user_id = u.id
      WHERE u.role IN ('user', 'teacher', 'admin')
        AND (
          $1::text IS NULL
          OR u.phone ILIKE $1
          OR ui.first_name ILIKE $1
          OR ui.last_name ILIKE $1
        )
      ORDER BY
        CASE u.role WHEN 'teacher' THEN 0 WHEN 'user' THEN 1 ELSE 2 END,
        ui.first_name ASC NULLS LAST,
        u.phone ASC
      LIMIT 200`,
    [searchParam],
  );
  return result.rows;
}

export async function adminAssignCourseTeacher(
  courseId: string,
  teacherId: string,
): Promise<CourseTeacherMutationResult> {
  const admin = await requireAdmin();
  if (!isCanonicalUuid(courseId) || !isCanonicalUuid(teacherId)) {
    return {
      success: false,
      status: 400,
      message: "شناسه دوره یا استاد نامعتبر است.",
      code: "VALIDATION_ERROR",
      error: {
        code: "INVALID_ID",
        message: "شناسه دوره یا استاد نامعتبر است.",
      },
    };
  }

  const client = await db.connect();
  try {
    await client.query("BEGIN");

    const course = await client.query(
      `SELECT id FROM lms_courses WHERE id = $1 FOR KEY SHARE`,
      [courseId],
    );
    if (!course.rows[0]) {
      await client.query("ROLLBACK");
      return {
        success: false,
        status: 404,
        message: "توانای موردنظر یافت نشد.",
        code: "NOT_FOUND",
        error: {
          code: "COURSE_NOT_FOUND",
          message: "توانای موردنظر یافت نشد.",
        },
      };
    }

    const user = await client.query<{ role: string }>(
      `SELECT role FROM users WHERE id = $1 FOR UPDATE`,
      [teacherId],
    );
    const currentRole = user.rows[0]?.role;
    if (!currentRole) {
      await client.query("ROLLBACK");
      return {
        success: false,
        status: 404,
        message: "کاربر انتخاب‌شده یافت نشد.",
        code: "NOT_FOUND",
        error: {
          code: "USER_NOT_FOUND",
          message: "کاربر انتخاب‌شده یافت نشد.",
        },
      };
    }

    const roleAction = courseTeacherRoleAction(currentRole);
    if (roleAction === "reject") {
      await client.query("ROLLBACK");
      return {
        success: false,
        status: 409,
        message:
          "کاربر منتخب نقش منتور دارد. سامانه فعلی نقش هم‌زمان منتور و استاد را پشتیبانی نمی‌کند.",
        code: "CONFLICT",
        error: {
          code: "ROLE_CONFLICT",
          message:
            "کاربر منتخب نقش منتور دارد. سامانه فعلی نقش هم‌زمان منتور و استاد را پشتیبانی نمی‌کند.",
        },
      };
    }
    if (roleAction === "promote") {
      await client.query(`UPDATE users SET role = 'teacher' WHERE id = $1`, [
        teacherId,
      ]);
    }

    const assigned = await client.query<{ id: string }>(
      `INSERT INTO lms_course_teacher_assignments
         (course_id, teacher_id, assigned_by)
       VALUES ($1, $2, $3)
       ON CONFLICT (course_id)
       DO UPDATE SET
         teacher_id = EXCLUDED.teacher_id,
         assigned_by = EXCLUDED.assigned_by,
         assigned_at = NOW()
       RETURNING id`,
      [courseId, teacherId, admin.user_id],
    );

    const assignment = await client.query<CourseTeacherAssignment>(
      `${ASSIGNMENT_SELECT}
       WHERE cta.id = $1`,
      [assigned.rows[0].id],
    );

    await client.query("COMMIT");
    revalidateCourseTeacherPaths(courseId);
    return {
      success: true,
      status: 200,
      message: "مسئول ارتباط آموزشی دوره ثبت شد.",
      assignment: assignment.rows[0],
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error(
      "course_teacher_assignment_failed",
      error instanceof Error ? error.message : "unknown error",
    );
    return {
      success: false,
      status: 500,
      message: "ثبت استاد دوره انجام نشد.",
      code: "DATABASE_ERROR",
      error: {
        code: "DATABASE_ERROR",
        message: "ثبت استاد دوره انجام نشد.",
      },
    };
  } finally {
    client.release();
  }
}

export async function adminRemoveCourseTeacher(
  courseId: string,
): Promise<CourseTeacherMutationResult> {
  await requireAdmin();
  if (!isCanonicalUuid(courseId)) {
    return {
      success: false,
      status: 400,
      message: "شناسه دوره نامعتبر است.",
      code: "VALIDATION_ERROR",
      error: { code: "INVALID_ID", message: "شناسه دوره نامعتبر است." },
    };
  }

  try {
    const result = await db.query(
      `DELETE FROM lms_course_teacher_assignments
        WHERE course_id = $1
        RETURNING id`,
      [courseId],
    );
    if (!result.rows[0]) {
      return {
        success: false,
        status: 404,
        message: "برای این دوره استادی ثبت نشده است.",
        code: "NOT_FOUND",
        error: {
          code: "ASSIGNMENT_NOT_FOUND",
          message: "برای این دوره استادی ثبت نشده است.",
        },
      };
    }

    revalidateCourseTeacherPaths(courseId);
    return {
      success: true,
      status: 200,
      message: "مسئول ارتباط آموزشی دوره حذف شد.",
    };
  } catch (error) {
    console.error(
      "course_teacher_removal_failed",
      error instanceof Error ? error.message : "unknown error",
    );
    return {
      success: false,
      status: 500,
      message: "حذف استاد دوره انجام نشد.",
      code: "DATABASE_ERROR",
      error: {
        code: "DATABASE_ERROR",
        message: "حذف استاد دوره انجام نشد.",
      },
    };
  }
}
