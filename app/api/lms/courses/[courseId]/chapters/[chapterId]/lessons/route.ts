import { NextRequest, NextResponse } from "next/server";
import { getLessons } from "@/data-layer/lms/lessons/getLessons";
import { assertLmsAccess } from "@/utils/lmsRbac";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ courseId: string; chapterId: string }> }
) {
  const { courseId, chapterId } = await params;

  try {
    await assertLmsAccess(courseId);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Forbidden";
    const status = msg.startsWith("Unauthorized") ? 401 : 403;
    return NextResponse.json({ error: msg }, { status });
  }

  const result = await getLessons(chapterId);
  return NextResponse.json(result, { status: result.status });
}
