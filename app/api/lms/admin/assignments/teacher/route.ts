import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/utils/authGuard";
import { db } from "@/utils/db";
import {
  adminAssignChapterTeacher,
  adminSearchChapterTeachers,
} from "@/data-layer/lms/assignments/chapterTeacherOwnership";
import { isCanonicalUuid } from "@/lib/lmsCommunication";
import {
  hasOnlyObjectKeys,
  isTrustedSameOriginMutation,
} from "@/lib/adminRequestSecurity";

// GET /api/lms/admin/assignments/teacher?courseId=<uuid>
export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const search = req.nextUrl.searchParams.get("search");
  if (search !== null) {
    try {
      return NextResponse.json(
        { candidates: await adminSearchChapterTeachers(search) },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "دریافت فهرست مدرس‌ها انجام نشد.",
          code: "DATABASE_ERROR",
        },
        { status: 500 },
      );
    }
  }

  const courseId = req.nextUrl.searchParams.get("courseId");
  if (courseId && !isCanonicalUuid(courseId)) {
    return NextResponse.json(
      { success: false, message: "شناسه دوره معتبر نیست.", code: "VALIDATION_ERROR" },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  let courseFilter = "";
  const params: string[] = [];

  if (courseId) {
    params.push(courseId);
    courseFilter = `AND c.course_id = $${params.length}`;
  }

  try {
    const result = await db.query(
      `SELECT tca.id, tca.teacher_id, tca.chapter_id, tca.assigned_at,
              u.phone  AS teacher_phone,
              ui.first_name AS teacher_first_name,
              ui.last_name  AS teacher_last_name,
              ch.title AS chapter_title,
              ch.order_index,
              lc.id    AS course_id,
              lc.title AS course_title,
              lc.slug  AS course_slug
         FROM lms_teacher_chapter_assignments tca
         JOIN users       u  ON u.id   = tca.teacher_id::uuid
    LEFT JOIN users_info  ui ON ui.user_id = tca.teacher_id::uuid
         JOIN lms_chapters ch ON ch.id = tca.chapter_id
         JOIN lms_courses  lc ON lc.id = ch.course_id
        WHERE 1=1 ${courseFilter}
        ORDER BY lc.title, ch.order_index`,
      params
    );

    return NextResponse.json(
      { assignments: result.rows, status: 200 },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error(
      "admin_teacher_assignments_read_failed",
      error instanceof Error ? error.message : "unknown",
    );
    return NextResponse.json(
      {
        success: false,
        message: "دریافت تخصیص‌های استاد انجام نشد.",
        code: "DATABASE_ERROR",
        error: "دریافت تخصیص‌های استاد انجام نشد.",
      },
      { status: 500 },
    );
  }
}

// POST /api/lms/admin/assignments/teacher
// Body: { commerceCourseId, lmsCourseId, chapterId, teacherId }
export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isTrustedSameOriginMutation(req)) {
    return NextResponse.json(
      { success: false, message: "مبدأ درخواست معتبر نیست.", code: "FORBIDDEN" },
      { status: 403 },
    );
  }

  const body = await req.json().catch(() => null);
  if (
    !hasOnlyObjectKeys(body, [
      "commerceCourseId",
      "lmsCourseId",
      "teacherId",
      "chapterId",
    ]) ||
    !isCanonicalUuid(body.commerceCourseId) ||
    !isCanonicalUuid(body.lmsCourseId) ||
    !isCanonicalUuid(body.teacherId) ||
    !isCanonicalUuid(body.chapterId)
  ) {
    return NextResponse.json(
      {
        success: false,
        message: "استاد و فصل الزامی هستند.",
        code: "VALIDATION_ERROR",
        error: "استاد و فصل الزامی هستند.",
      },
      { status: 400 },
    );
  }

  const result = await adminAssignChapterTeacher({
    commerceCourseId: body.commerceCourseId as string,
    lmsCourseId: body.lmsCourseId as string,
    chapterId: body.chapterId as string,
    teacherId: body.teacherId as string,
  });
  const status = result.success
    ? 200
    : result.code === "VALIDATION_ERROR"
      ? 400
      : result.code === "NOT_FOUND"
        ? 404
        : result.code === "CONFLICT"
          ? 409
          : 500;
  return NextResponse.json(result, { status });
}
