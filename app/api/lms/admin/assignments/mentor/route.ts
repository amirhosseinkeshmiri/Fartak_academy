import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/utils/authGuard";
import { db } from "@/utils/db";
import { assignMentorToStudent } from "@/data-layer/lms/assignments/assignMentorToStudent";
import { isCanonicalUuid } from "@/lib/lmsCommunication";
import {
  hasOnlyObjectKeys,
  isTrustedSameOriginMutation,
} from "@/lib/adminRequestSecurity";
import { adminSearchMentors } from "@/data-layer/lms/assignments/mentorCommunicationAdmin";

// GET /api/lms/admin/assignments/mentor?courseId=<uuid>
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
        { candidates: await adminSearchMentors(search) },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "دریافت فهرست منتورها انجام نشد.",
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
    courseFilter = `AND msa.course_id = $${params.length}`;
  }

  try {
    const result = await db.query(
      `SELECT msa.id, msa.mentor_id, msa.student_id, msa.course_id, msa.assigned_at,
              mu.phone     AS mentor_phone,
              mui.first_name AS mentor_first_name,
              mui.last_name  AS mentor_last_name,
              su.phone     AS student_phone,
              sui.first_name AS student_first_name,
              sui.last_name  AS student_last_name,
              lc.title AS course_title,
              lc.slug  AS course_slug
         FROM lms_mentor_student_assignments msa
         JOIN users       mu  ON mu.id  = msa.mentor_id::uuid
    LEFT JOIN users_info  mui ON mui.user_id = msa.mentor_id::uuid
         JOIN users       su  ON su.id  = msa.student_id::uuid
    LEFT JOIN users_info  sui ON sui.user_id = msa.student_id::uuid
         JOIN lms_courses lc  ON lc.id = msa.course_id
        WHERE 1=1 ${courseFilter}
        ORDER BY lc.title, msa.assigned_at DESC`,
      params
    );

    return NextResponse.json(
      { assignments: result.rows, status: 200 },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error(
      "admin_mentor_assignments_read_failed",
      error instanceof Error ? error.message : "unknown",
    );
    return NextResponse.json(
      {
        success: false,
        message: "دریافت تخصیص‌های منتور انجام نشد.",
        code: "DATABASE_ERROR",
        error: "دریافت تخصیص‌های منتور انجام نشد.",
      },
      { status: 500 },
    );
  }
}

// POST /api/lms/admin/assignments/mentor
// Body: { mentorId: string, studentId: string, courseId: string }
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
    !hasOnlyObjectKeys(body, ["mentorId", "studentId", "courseId"]) ||
    !isCanonicalUuid(body.mentorId) ||
    !isCanonicalUuid(body.studentId) ||
    !isCanonicalUuid(body.courseId)
  ) {
    return NextResponse.json(
      {
        success: false,
        message: "منتور، دانشجو و دوره الزامی هستند.",
        code: "VALIDATION_ERROR",
        error: "منتور، دانشجو و دوره الزامی هستند.",
      },
      { status: 400 },
    );
  }

  const result = await assignMentorToStudent(body.mentorId, body.studentId, body.courseId);
  return NextResponse.json(result, { status: result.status });
}
