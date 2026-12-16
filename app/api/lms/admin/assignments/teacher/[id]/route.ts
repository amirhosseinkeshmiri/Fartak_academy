import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/utils/authGuard";
import { adminRemoveChapterTeacher } from "@/data-layer/lms/assignments/chapterTeacherOwnership";
import { isTrustedSameOriginMutation } from "@/lib/adminRequestSecurity";

// DELETE /api/lms/admin/assignments/teacher/[id]
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

  const { id } = await params;
  const commerceCourseId = req.nextUrl.searchParams.get("commerceCourseId");
  const lmsCourseId = req.nextUrl.searchParams.get("lmsCourseId");
  const result = await adminRemoveChapterTeacher({
    chapterId: id,
    commerceCourseId: commerceCourseId ?? "",
    lmsCourseId: lmsCourseId ?? "",
  });
  const status = result.success
    ? 200
    : result.code === "VALIDATION_ERROR"
      ? 400
      : result.code === "NOT_FOUND"
        ? 404
        : 500;
  return NextResponse.json(result, { status });
}
