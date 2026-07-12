import { NextRequest, NextResponse } from "next/server";
import { getMentorStudents } from "@/data-layer/lms/rbac/getMentorStudents";

// GET /api/lms/mentor/students?courseId=<uuid>
// Returns only the students assigned to the authenticated mentor.
export async function GET(req: NextRequest) {
  const courseId = req.nextUrl.searchParams.get("courseId") ?? undefined;

  try {
    const students = await getMentorStudents(courseId);
    return NextResponse.json({ students }, { status: 200 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Forbidden";
    const status = msg.startsWith("Unauthorized") ? 401 : 403;
    return NextResponse.json({ error: msg }, { status });
  }
}
