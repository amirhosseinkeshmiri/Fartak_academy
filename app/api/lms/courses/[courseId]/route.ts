import { NextRequest, NextResponse } from "next/server";
import { db } from "@/utils/db";
import type { LmsCourse } from "@/features/lms/courses/types/lmsCourse";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ courseId: string }> }
) {
  const { courseId } = await params;

  if (!UUID_RE.test(courseId)) {
    return NextResponse.json({ error: "invalid course id", status: 400 }, { status: 400 });
  }

  try {
    const result = await db.query<LmsCourse>(
      `SELECT id, slug, title, title_en, description, image, status, price::float8 AS price,
              instructor_name, instructor_bio, created_at, updated_at
         FROM lms_courses
        WHERE id = $1
        LIMIT 1`,
      [courseId],
    );

    const course = result.rows[0];
    if (!course) {
      return NextResponse.json({ error: "course not found", status: 404 }, { status: 404 });
    }

    return NextResponse.json({ course, status: 200 }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unknown error",
        status: 500,
      },
      { status: 500 },
    );
  }
}
