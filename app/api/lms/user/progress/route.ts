import { NextRequest, NextResponse } from "next/server";
import { markLessonComplete } from "@/data-layer/lms/user/markLessonComplete";

// POST /api/lms/user/progress
// Body: { lessonId: string, completed: boolean }
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body?.lessonId || typeof body.completed !== "boolean") {
    return NextResponse.json({ error: "lessonId and completed required" }, { status: 400 });
  }

  const result = await markLessonComplete(body.lessonId, body.completed);
  if (result.error) {
    const status = result.error.startsWith("Forbidden") ? 403 : 400;
    return NextResponse.json(result, { status });
  }

  return NextResponse.json(result);
}
