import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/utils/authGuard";
import { removeMentorAssignment } from "@/data-layer/lms/assignments/removeMentorAssignment";
import { isTrustedSameOriginMutation } from "@/lib/adminRequestSecurity";

// DELETE /api/lms/admin/assignments/mentor/[id]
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
  const result = await removeMentorAssignment(
    id,
    req.nextUrl.searchParams.get("studentId") ?? "",
    req.nextUrl.searchParams.get("courseId") ?? "",
  );
  return NextResponse.json(result, { status: result.status });
}
