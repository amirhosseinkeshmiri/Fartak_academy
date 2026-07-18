import { db } from "@/utils/db";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/data-layer/user/getSession";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const integrity = await db.query<{ missing_count: number }>(
      `
      SELECT COUNT(*)::int AS missing_count
        FROM cart c
        CROSS JOIN LATERAL unnest(COALESCE(c.courses_id, ARRAY[]::uuid[])) course_id
        LEFT JOIN courses course ON course.id = course_id
       WHERE c.user_id = $1
         AND c.status = 'pending'
         AND course.id IS NULL
      `,
      [session.user_id],
    );
    if ((integrity.rows[0]?.missing_count ?? 0) > 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Cart contains an unavailable course. Contact support.",
        },
        { status: 409 },
      );
    }

    const result = await db.query(
      `SELECT get_pending_cart($1) AS data`,
      [session.user_id]
    );

    const data = result.rows[0]?.data;

    if (!data) {
      return NextResponse.json({ success: false, message: "Cart not found" }, { status: 200 });
    }

    return NextResponse.json({ success: true, res: data }, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const courseId = typeof body.course === "string" ? body.course.trim() : "";

    if (!courseId) {
      return NextResponse.json({ message: "Course is required" }, { status: 400 });
    }

    // Lock the selected course for the duration of this statement. The delete
    // guard installed by migration 019 will see the newly-created cart
    // reference before a concurrent course deletion can proceed.
    const added = await db.query(
      `
      SELECT add_to_cart($1, course.id)
        FROM (
          SELECT id
            FROM courses
           WHERE id::text = $2
             AND is_listed = TRUE
           FOR KEY SHARE
        ) course
      `,
      [session.user_id, courseId],
    );
    if (added.rows.length === 0) {
      return NextResponse.json({ message: "Course not found" }, { status: 404 });
    }

    return NextResponse.json({ message: "success" }, { status: 200 });
  } catch {
    return NextResponse.json({ message: "failed" }, { status: 500 });
  }
}
