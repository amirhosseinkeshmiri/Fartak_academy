import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/utils/authGuard";
import { removeTeacherAssignment } from "@/data-layer/lms/assignments/removeTeacherAssignment";

// DELETE /api/lms/admin/assignments/teacher/[id]
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const result = await removeTeacherAssignment(id);
  return NextResponse.json(result, { status: result.status });
}
