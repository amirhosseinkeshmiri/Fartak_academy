import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { getSession } from "@/data-layer/user/getSession";
import { db } from "@/utils/db";
import { userHasCourse } from "@/lib/courseOwnership";

export async function POST() {
  const requestId = randomUUID();
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { success: false, code: "UNAUTHORIZED", requestId },
      { status: 401 },
    );
  }

  try {
    // The client supplies no course or context flag. PostgreSQL derives the
    // current purchasable commerce course from the trusted Tavana LMS link.
    const trusted = await db.query<{
      commerce_course_id: string;
      lms_course_id: string;
    }>(
      `SELECT
         lms.id::text AS lms_course_id,
         commerce.id::text AS commerce_course_id
       FROM lms_courses lms
       JOIN courses commerce ON commerce.id = lms.commerce_course_id
       WHERE lms.program_key = 'tavana'
         AND lms.status = 'published'
         AND commerce.status = 'active'
       ORDER BY lms.created_at DESC
       LIMIT 1`,
    );
    const course = trusted.rows[0];
    if (!course) {
      console.warn("tavana_cart_add_rejected", {
        requestId,
        purchaseContext: "tavana_registration",
        reason: "active_trusted_tavana_course_not_found",
      });
      return NextResponse.json(
        { success: false, code: "TAVANA_UNAVAILABLE", requestId },
        { status: 404 },
      );
    }

    if (await userHasCourse(session.user_id, course.commerce_course_id)) {
      return NextResponse.json(
        {
          success: false,
          code: "COURSE_ALREADY_OWNED",
          requestId,
        },
        { status: 409 },
      );
    }

    const added = await db.query(
      `WITH trusted_tavana AS (
         SELECT commerce.id AS commerce_course_id
         FROM lms_courses lms
         JOIN courses commerce ON commerce.id = lms.commerce_course_id
         WHERE lms.id = $2::uuid
           AND lms.program_key = 'tavana'
           AND lms.status = 'published'
           AND commerce.status = 'active'
         FOR KEY SHARE OF commerce
       )
       SELECT add_to_cart($1, trusted_tavana.commerce_course_id)
       FROM trusted_tavana`,
      [session.user_id, course.lms_course_id],
    );
    if (added.rows.length === 0) {
      return NextResponse.json(
        { success: false, code: "TAVANA_UNAVAILABLE", requestId },
        { status: 404 },
      );
    }

    console.info("tavana_cart_add_complete", {
      requestId,
      lmsCourseId: course.lms_course_id,
      commerceCourseId: course.commerce_course_id,
      purchaseContext: "tavana_registration",
    });
    return NextResponse.json(
      { success: true, status: "added", requestId },
      { status: 200 },
    );
  } catch (error) {
    console.error("tavana_cart_add_failed", {
      requestId,
      purchaseContext: "tavana_registration",
      databaseCode:
        typeof error === "object" && error !== null && "code" in error
          ? String(error.code)
          : undefined,
    });
    return NextResponse.json(
      { success: false, code: "TAVANA_CART_ADD_FAILED", requestId },
      { status: 500 },
    );
  }
}
