import { db } from "@/utils/db";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/data-layer/user/getSession";
import {
  classifyCart,
  computeUnavailableCourseIds,
  type CartApiError,
} from "@/lib/cartContract";
import { calculateCartPricing } from "@/lib/cartPricing";
import { randomUUID } from "crypto";

function jsonWithRequestId(
  body: Record<string, unknown>,
  status: number,
  requestId: string,
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "X-Request-ID": requestId,
    },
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

function maskIdentifier(value: string): string {
  return value.length > 12
    ? `${value.slice(0, 8)}…${value.slice(-4)}`
    : "invalid";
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
      cart_course_ids: string[];
      available_course_ids: string[];
      locked_course_ids: string[];
      signup_model: string | null;
    }>(
      `
      SELECT
        get_pending_cart($1) AS data,
        ARRAY(
          SELECT DISTINCT cart_course.course_id::text
            FROM cart c
            CROSS JOIN LATERAL
              unnest(COALESCE(c.courses_id, ARRAY[]::uuid[]))
              AS cart_course(course_id)
           WHERE c.user_id = $1
             AND c.status = 'pending'
           ORDER BY cart_course.course_id::text
        ) AS cart_course_ids,
        ARRAY(
          SELECT DISTINCT available_course.id::text
            FROM cart c
            CROSS JOIN LATERAL
              unnest(COALESCE(c.courses_id, ARRAY[]::uuid[]))
              AS cart_course(course_id)
            JOIN courses available_course
              ON available_course.id = cart_course.course_id
           WHERE c.user_id = $1
             AND c.status = 'pending'
           ORDER BY available_course.id::text
        ) AS available_course_ids,
        ARRAY(
          SELECT DISTINCT locked_course.course_id::text
            FROM cart c
            CROSS JOIN LATERAL
              unnest(COALESCE(c.locked_courses_id, ARRAY[]::uuid[]))
              AS locked_course(course_id)
           WHERE c.user_id = $1
             AND c.status = 'pending'
           ORDER BY locked_course.course_id::text
        ) AS locked_course_ids,
        (
          SELECT ui.signup_model
            FROM users_info ui
           WHERE ui.user_id = $1
           LIMIT 1
        ) AS signup_model
      `,
      [session.user_id],
    );

    const data = result.rows[0]?.data;
    if (!Array.isArray(data)) {
      throw new Error("get_pending_cart returned a non-array result");
    }

    const cartCourseIds = result.rows[0]?.cart_course_ids;
    const availableCourseIds = result.rows[0]?.available_course_ids;
    const lockedCourseIds = result.rows[0]?.locked_course_ids;
    if (
      !Array.isArray(cartCourseIds) ||
      !Array.isArray(availableCourseIds) ||
      !Array.isArray(lockedCourseIds)
    ) {
      throw new Error("Cart availability query returned a non-array result");
    }

    const unavailableCourseIds = computeUnavailableCourseIds(
      cartCourseIds,
      availableCourseIds,
    );
    const pricedData = data.map((cart) => {
      if (
        typeof cart !== "object" ||
        cart === null ||
        !("courses" in cart) ||
        !Array.isArray(cart.courses)
      ) {
        throw new Error("Cart result is missing its courses array");
      }

      const pricesTomans = cart.courses.map((course: unknown) => {
        if (
          typeof course !== "object" ||
          course === null ||
          !("price" in course)
        ) {
          throw new Error("Cart course is missing its price");
        }
        const price = Number(course.price);
        if (!Number.isSafeInteger(price) || price < 0) {
          throw new Error("Cart course has an invalid price");
        }
        return price;
      });

      return {
        ...cart,
        pricing: calculateCartPricing({
          pricesTomans,
          signupModel: result.rows[0]?.signup_model ?? null,
        }),
      };
    });
    const body = classifyCart(pricedData, unavailableCourseIds, requestId);

    console.info("cart_availability_trace", {
      requestId,
      pendingCartIds: pricedData.flatMap((cart) => {
        if (
          typeof cart === "object" &&
          cart !== null &&
          "uuid" in cart &&
          typeof cart.uuid === "string"
        ) {
          return [maskIdentifier(cart.uuid)];
        }
        return [];
      }),
      cartCourseIds: cartCourseIds.map(maskIdentifier),
      availableCourseIds: availableCourseIds.map(maskIdentifier),
      lockedCourseIds: lockedCourseIds.map(maskIdentifier),
      unavailableCourseIds: unavailableCourseIds.map(maskIdentifier),
      response: {
        success: body.success,
        status: body.status,
        cartCount: body.res.length,
        unavailableCourseIds: body.unavailableCourseIds.map(maskIdentifier),
      },
    });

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
