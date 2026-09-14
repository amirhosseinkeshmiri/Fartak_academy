import { db } from "@/utils/db";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/data-layer/user/getSession";
import {
  blockingUnavailableCourseIds,
  classifyCart,
  computeUnavailableCourseIds,
  normalizeCourseIds,
  type CartApiError,
} from "@/lib/cartContract";
import { calculateCartPricing } from "@/lib/cartPricing";
import { randomUUID } from "crypto";
import { getInnovationFundEligibility } from "@/data-layer/cart/getInnovationFundEligibility";
import { userHasCourse } from "@/lib/courseOwnership";

const CART_BUILD_VERSION = `${
  process.env.GIT_COMMIT_SHA ?? "6142a8b"
}-cart-valid-set-v1`;

function jsonWithRequestId(
  body: Record<string, unknown>,
  status: number,
  requestId: string,
) {
  return NextResponse.json(
    { ...body, buildVersion: CART_BUILD_VERSION },
    {
      status,
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
        "X-Request-ID": requestId,
      },
    },
  );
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
    const [result, innovationFundEligibility] = await Promise.all([
      db.query<{
        data: unknown;
        cart_course_ids: unknown[];
        available_course_ids: unknown[];
        locked_course_ids: unknown[];
        signup_model: string | null;
        tavana_course_ids: unknown[];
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
             AND available_course.status = 'active'
             AND (
               available_course.is_listed = TRUE
               OR EXISTS (
                 SELECT 1
                 FROM lms_courses trusted_lms
                 WHERE trusted_lms.commerce_course_id = available_course.id
                   AND trusted_lms.program_key = 'tavana'
                   AND trusted_lms.status = 'published'
               )
             )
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
        ) AS signup_model,
        ARRAY(
          SELECT DISTINCT lms.commerce_course_id::text
          FROM cart c
          JOIN lms_courses lms
            ON lms.commerce_course_id = ANY(
              COALESCE(c.courses_id, ARRAY[]::uuid[])
            )
          WHERE c.user_id = $1
            AND c.status = 'pending'
            AND lms.program_key = 'tavana'
          ORDER BY lms.commerce_course_id::text
        ) AS tavana_course_ids
      `,
        [session.user_id],
      ),
      getInnovationFundEligibility(session.user_id),
    ]);

    const data = result.rows[0]?.data;
    if (!Array.isArray(data)) {
      throw new Error("get_pending_cart returned a non-array result");
    }

    const cartCourseIds = result.rows[0]?.cart_course_ids;
    const availableCourseIds = result.rows[0]?.available_course_ids;
    const lockedCourseIds = result.rows[0]?.locked_course_ids;
    const tavanaCourseIds = result.rows[0]?.tavana_course_ids;
    if (
      !Array.isArray(cartCourseIds) ||
      !Array.isArray(availableCourseIds) ||
      !Array.isArray(lockedCourseIds) ||
      !Array.isArray(tavanaCourseIds)
    ) {
      throw new Error("Cart availability query returned a non-array result");
    }

    const ignoredCourseIds = computeUnavailableCourseIds(
      cartCourseIds,
      availableCourseIds,
    );
    const unavailableCourseIds = blockingUnavailableCourseIds(
      ignoredCourseIds,
      availableCourseIds,
    );
    const pricedData = data.map((cart) => {
      if (typeof cart !== "object" || cart === null || !("courses" in cart)) {
        throw new Error("Cart result is missing its courses array");
      }

      const courses = cart.courses === null ? [] : cart.courses;
      if (!Array.isArray(courses)) {
        throw new Error("Cart result has an invalid courses value");
      }

      const pricesTomans = courses.map((course: unknown) => {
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
      const normalizedTavanaCourseIds = new Set(
        normalizeCourseIds(tavanaCourseIds),
      );
      const tavanaCourseFlags = courses.map((course: unknown) => {
        if (
          typeof course !== "object" ||
          course === null ||
          !("id" in course) ||
          typeof course.id !== "string"
        ) {
          throw new Error("Cart course is missing its ID");
        }
        return normalizedTavanaCourseIds.has(course.id.toLowerCase());
      });

      return {
        ...cart,
        courses,
        pricing: calculateCartPricing({
          pricesTomans,
          signupModel: result.rows[0]?.signup_model ?? null,
          innovationFundEligible: innovationFundEligibility.eligible,
          tavanaCourseFlags,
        }),
      };
    });
    const body = {
      ...classifyCart(pricedData, unavailableCourseIds, requestId),
      buildVersion: CART_BUILD_VERSION,
    };
    const pendingCartIds = pricedData.flatMap((cart) => {
      if (
        typeof cart === "object" &&
        cart !== null &&
        "uuid" in cart &&
        typeof cart.uuid === "string"
      ) {
        return [cart.uuid];
      }
      return [];
    });

    console.info("cart_availability_trace", {
      requestId,
      buildVersion: CART_BUILD_VERSION,
      pendingCartIds: pendingCartIds.map(maskIdentifier),
      rawCartCourseValueKinds: cartCourseIds.map((value) =>
        value === null ? "null" : Array.isArray(value) ? "array" : typeof value,
      ),
      rawCartCourseIds: cartCourseIds.flatMap((value) =>
        typeof value === "string" ? [maskIdentifier(value)] : [],
      ),
      normalizedCartCourseIds:
        normalizeCourseIds(cartCourseIds).map(maskIdentifier),
      rawLockedCourseIds: lockedCourseIds.flatMap((value) =>
        typeof value === "string" ? [maskIdentifier(value)] : [],
      ),
      rawLockedCourseValueKinds: lockedCourseIds.map((value) =>
        value === null ? "null" : Array.isArray(value) ? "array" : typeof value,
      ),
      normalizedLockedCourseIds:
        normalizeCourseIds(lockedCourseIds).map(maskIdentifier),
      joinedCourseIds:
        normalizeCourseIds(availableCourseIds).map(maskIdentifier),
      availableCourseIds:
        normalizeCourseIds(availableCourseIds).map(maskIdentifier),
      ignoredCourseIds: ignoredCourseIds.map(maskIdentifier),
      unavailableCourseIds: unavailableCourseIds.map(maskIdentifier),
      visibleCourseCount: pricedData.reduce((count, cart) => {
        if (
          typeof cart === "object" &&
          cart !== null &&
          "courses" in cart &&
          Array.isArray(cart.courses)
        ) {
          return count + cart.courses.length;
        }
        return count;
      }, 0),
      response: {
        success: body.success,
        status: body.status,
        cartCount: body.res.length,
        unavailableCourseIds: body.unavailableCourseIds.map(maskIdentifier),
      },
    });

    if (
      process.env.NODE_ENV !== "production" &&
      process.env.CART_EXACT_DIAGNOSTICS === "true"
    ) {
      console.info("cart_availability_exact_development", {
        requestId,
        pendingCartIds,
        rawCartCourseIds: cartCourseIds,
        normalizedCartCourseIds: normalizeCourseIds(cartCourseIds),
        rawLockedCourseIds: lockedCourseIds,
        normalizedLockedCourseIds: normalizeCourseIds(lockedCourseIds),
        joinedCourseIds: normalizeCourseIds(availableCourseIds),
        ignoredCourseIds,
        unavailableCourseIds,
        finalStatus: body.status,
      });
    }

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

    if (await userHasCourse(session.user_id, courseId)) {
      return jsonWithRequestId(
        {
          success: false,
          error: {
            code: "COURSE_ALREADY_OWNED",
            message: "You already own this course.",
          },
          requestId,
        },
        409,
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
             AND status = 'active'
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
