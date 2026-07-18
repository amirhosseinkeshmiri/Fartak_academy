import { db } from "@/utils/db";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/data-layer/user/getSession";
import { classifyCart, type CartApiError } from "@/lib/cartContract";
import { randomUUID } from "crypto";

function jsonWithRequestId(
  body: Record<string, unknown>,
  status: number,
  requestId: string,
) {
  return NextResponse.json(body, {
    status,
    headers: { "X-Request-ID": requestId },
  });
}

function databaseErrorCode(error: unknown): string | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return error.code;
  }
  return undefined;
}

export async function GET() {
  const requestId = randomUUID();
  const session = await getSession();
  if (!session) {
    const body: CartApiError = {
      success: false,
      status: "unauthenticated",
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication is required.",
      },
      requestId,
    };
    return jsonWithRequestId(body, 401, requestId);
  }

  try {
    const result = await db.query<{
      data: unknown;
      unavailable_course_ids: string[];
    }>(
      `
      SELECT
        get_pending_cart($1) AS data,
        ARRAY(
          SELECT DISTINCT course_id::text
            FROM cart c
            CROSS JOIN LATERAL
              unnest(COALESCE(c.courses_id, ARRAY[]::uuid[])) course_id
            LEFT JOIN courses course ON course.id = course_id
           WHERE c.user_id = $1
             AND c.status = 'pending'
             AND course.id IS NULL
           ORDER BY course_id::text
        ) AS unavailable_course_ids
      `,
      [session.user_id],
    );

    const data = result.rows[0]?.data;
    if (!Array.isArray(data)) {
      throw new Error("get_pending_cart returned a non-array result");
    }

    const unavailableCourseIds =
      result.rows[0]?.unavailable_course_ids ?? [];
    const body = classifyCart(data, unavailableCourseIds, requestId);
    return jsonWithRequestId(
      body,
      body.status === "unavailable" ? 409 : 200,
      requestId,
    );
  } catch (error) {
    console.error("cart_request_failed", {
      requestId,
      category: "database_or_shape_error",
      databaseCode: databaseErrorCode(error),
    });
    const body: CartApiError = {
      success: false,
      status: "error",
      error: {
        code: "CART_LOAD_FAILED",
        message: "The cart could not be loaded.",
      },
      requestId,
    };
    return jsonWithRequestId(body, 500, requestId);
  }
}

export async function POST(req: NextRequest) {
  const requestId = randomUUID();
  const session = await getSession();
  if (!session) {
    return jsonWithRequestId(
      {
        success: false,
        status: "unauthenticated",
        error: { code: "UNAUTHORIZED", message: "Authentication is required." },
        requestId,
      },
      401,
      requestId,
    );
  }

  try {
    const body = await req.json();
    const courseId = typeof body.course === "string" ? body.course.trim() : "";

    if (!courseId) {
      return jsonWithRequestId(
        { success: false, error: { code: "COURSE_REQUIRED" }, requestId },
        400,
        requestId,
      );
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
      return jsonWithRequestId(
        { success: false, error: { code: "COURSE_NOT_FOUND" }, requestId },
        404,
        requestId,
      );
    }

    return jsonWithRequestId(
      { success: true, status: "added", requestId },
      200,
      requestId,
    );
  } catch (error) {
    console.error("cart_add_failed", {
      requestId,
      category: "database_or_request_error",
      databaseCode: databaseErrorCode(error),
    });
    return jsonWithRequestId(
      {
        success: false,
        error: { code: "CART_ADD_FAILED" },
        requestId,
      },
      500,
      requestId,
    );
  }
}
