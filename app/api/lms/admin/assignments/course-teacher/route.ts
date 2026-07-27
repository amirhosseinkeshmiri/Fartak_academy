import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/data-layer/user/getSession";
import {
  adminAssignCourseTeacher,
  adminGetCourseTeacher,
  adminGetCourseTeacherCandidates,
  adminRemoveCourseTeacher,
} from "@/data-layer/lms/assignments/courseTeacherAssignments";
import { isCanonicalUuid } from "@/lib/lmsCommunication";
import {
  hasOnlyObjectKeys,
  isTrustedSameOriginMutation,
} from "@/lib/adminRequestSecurity";

function errorResponse(
  status: number,
  code: string,
  message: string,
) {
  return NextResponse.json(
    { success: false, error: { code, message } },
    { status },
  );
}

async function authorizeAdmin() {
  const session = await getSession();
  if (!session) {
    return errorResponse(401, "UNAUTHENTICATED", "ورود به حساب لازم است.");
  }
  if (session.role !== "admin") {
    return errorResponse(403, "FORBIDDEN", "دسترسی مدیر لازم است.");
  }
  return null;
}

export async function GET(req: NextRequest) {
  const authError = await authorizeAdmin();
  if (authError) return authError;

  if (req.nextUrl.searchParams.get("resource") === "candidates") {
    const search = req.nextUrl.searchParams.get("search")?.trim() ?? "";
    if (search.length > 100) {
      return errorResponse(400, "INVALID_SEARCH", "عبارت جستجو نامعتبر است.");
    }
    const candidates = await adminGetCourseTeacherCandidates(search);
    return NextResponse.json(
      { success: true, candidates },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const courseId = req.nextUrl.searchParams.get("courseId");
  if (!isCanonicalUuid(courseId)) {
    return errorResponse(400, "INVALID_ID", "شناسه دوره نامعتبر است.");
  }

  const assignment = await adminGetCourseTeacher(courseId);
  return NextResponse.json(
    { success: true, assignment },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(req: NextRequest) {
  const authError = await authorizeAdmin();
  if (authError) return authError;
  if (!isTrustedSameOriginMutation(req)) {
    return errorResponse(403, "UNTRUSTED_ORIGIN", "مبدأ درخواست معتبر نیست.");
  }

  const body = await req.json().catch(() => null);
  if (
    !hasOnlyObjectKeys(body, ["courseId", "teacherId"]) ||
    !isCanonicalUuid(body.courseId) ||
    !isCanonicalUuid(body.teacherId)
  ) {
    return errorResponse(
      400,
      "INVALID_PAYLOAD",
      "شناسه معتبر دوره و استاد الزامی است.",
    );
  }

  const result = await adminAssignCourseTeacher(
    body.courseId,
    body.teacherId,
  );
  return NextResponse.json(result, { status: result.status });
}

export async function DELETE(req: NextRequest) {
  const authError = await authorizeAdmin();
  if (authError) return authError;
  if (!isTrustedSameOriginMutation(req)) {
    return errorResponse(403, "UNTRUSTED_ORIGIN", "مبدأ درخواست معتبر نیست.");
  }

  const courseId = req.nextUrl.searchParams.get("courseId");
  if (!isCanonicalUuid(courseId)) {
    return errorResponse(400, "INVALID_ID", "شناسه دوره نامعتبر است.");
  }

  const result = await adminRemoveCourseTeacher(courseId);
  return NextResponse.json(result, { status: result.status });
}
