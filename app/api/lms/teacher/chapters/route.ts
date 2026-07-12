import { NextRequest, NextResponse } from "next/server";
import { getTeacherChapters } from "@/data-layer/lms/rbac/getTeacherChapters";

// GET /api/lms/teacher/chapters?courseId=<uuid>
// Returns only the chapters assigned to the authenticated teacher.
export async function GET(req: NextRequest) {
  const courseId = req.nextUrl.searchParams.get("courseId") ?? undefined;

  try {
    const result = await getTeacherChapters(courseId);
    return NextResponse.json(result, { status: result.status });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Forbidden";
    const status = msg.startsWith("Unauthorized") ? 401 : 403;
    return NextResponse.json({ error: msg }, { status });
  }
}
