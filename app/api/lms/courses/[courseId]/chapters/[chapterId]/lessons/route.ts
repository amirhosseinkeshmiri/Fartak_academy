import { NextRequest, NextResponse } from "next/server";
import { getLessons } from "@/data-layer/lms/lessons/getLessons";
import { assertCourseChapterAccess } from "@/utils/lmsRbac";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ courseId: string; chapterId: string }> }
) {
  const { courseId, chapterId } = await params;

  try {
    await assertCourseChapterAccess(courseId, chapterId);
  } catch {
    return NextResponse.json({ error: "دسترسی مجاز نیست." }, { status: 403 });
  }

  const result = await getLessons(chapterId);
  return NextResponse.json(result, { status: result.status });
}
