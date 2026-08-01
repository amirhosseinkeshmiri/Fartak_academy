import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { getSession } from "@/data-layer/user/getSession";
import { db } from "@/utils/db";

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
    const added = await db.query<{
      commerce_course_id: string;
      lms_course_id: string;
    }>(
      `WITH trusted_tavana AS (
         SELECT
           lms.id AS lms_course_id,
           commerce.id AS commerce_course_id
         FROM lms_courses lms
         JOIN courses commerce ON commerce.id = lms.commerce_course_id
         WHERE lms.program_key = 'tavana'
           AND lms.status = 'published'
           AND commerce.status = 'active'
         ORDER BY lms.created_at DESC
         LIMIT 1
         FOR KEY SHARE OF commerce
       )
       SELECT
         trusted_tavana.lms_course_id::text,
         trusted_tavana.commerce_course_id::text,
         add_to_cart($1, trusted_tavana.commerce_course_id)
       FROM trusted_tavana`,
      [session.user_id],
    );
    const course = added.rows[0];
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
