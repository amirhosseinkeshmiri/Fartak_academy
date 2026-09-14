import { NextRequest, NextResponse } from "next/server";
import { db } from "@/utils/db";
import { getSession } from "@/data-layer/user/getSession";
import {
  createSepTokenPayload,
  resolveSepCallbackUrl,
  SEP_SEND_TOKEN_URL,
  SEP_TOKEN_URL,
} from "@/lib/sepPayment";
import { calculateCartPricing } from "@/lib/cartPricing";
import { getInnovationFundEligibility } from "@/data-layer/cart/getInnovationFundEligibility";
import { getOwnedCourseIds } from "@/lib/courseOwnership";

export async function POST(request: NextRequest) {
  try {
    // ── STEP 1: Authenticate ──────────────────────────────────────────────────
    const session = await getSession();
    if (!session) {
      console.warn("PAYMENT ERROR: No session — unauthorized");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    let innovationFundEligibility;
    try {
      innovationFundEligibility = await getInnovationFundEligibility(
        session.user_id,
      );
    } catch (error) {
      console.error("innovation_fund_eligibility_failed", {
        userId: session.user_id,
        stage: "payment_quote",
        databaseCode:
          typeof error === "object" && error !== null && "code" in error
            ? String(error.code)
            : undefined,
      });
      return NextResponse.json(
        {
          error:
            "در حال حاضر امکان بررسی شرایط یارانه وجود ندارد. لطفاً دوباره تلاش کنید.",
        },
        { status: 503 },
      );
    }
    // ── STEP 2: Parse body ────────────────────────────────────────────────────
    const body = await request.json();
    const { resNumber, discountCode, withTax } = body;

    if (!resNumber) {
      console.warn("PAYMENT ERROR: Missing resNumber in body");
      return NextResponse.json(
        { error: "Cart ID is required" },
        { status: 400 },
      );
    }
    // ── STEP 3: Load cart ─────────────────────────────────────────────────────
    let cartRows;
    try {
      cartRows = await db.query<{
        course_id: string;
        price: string;
        signup_model: string | null;
        is_tavana: boolean;
      }>(
        `
        SELECT
          c.id::text AS course_id,
          c.price::text,
          ui.signup_model,
          EXISTS (
            SELECT 1
            FROM lms_courses lms_course
            WHERE lms_course.commerce_course_id = c.id
              AND lms_course.program_key = 'tavana'
          ) AS is_tavana
        FROM cart ca
        JOIN courses c
          ON c.id = ANY(COALESCE(ca.courses_id, ARRAY[]::uuid[]))
         AND c.status = 'active'
         AND (
           c.is_listed = TRUE
           OR EXISTS (
             SELECT 1
             FROM lms_courses trusted_purchase_lms
             WHERE trusted_purchase_lms.commerce_course_id = c.id
               AND trusted_purchase_lms.program_key = 'tavana'
               AND trusted_purchase_lms.status = 'published'
           )
         )
        LEFT JOIN users_info ui ON ui.user_id = ca.user_id
        WHERE ca.uuid = $1
          AND ca.user_id = $2
          AND ca.status = 'pending'
        ORDER BY c.id
        `,
        [resNumber, session.user_id],
      );
    } catch (err) {
      console.error("PAYMENT ERROR: Cart query failed:", err);
      return NextResponse.json(
        { error: "Database error loading cart" },
        { status: 500 },
      );
    }

    if (cartRows.rows.length === 0) {
      console.warn("PAYMENT ERROR: Cart not found or already processed");
      return NextResponse.json(
        { error: "Cart not found or already processed" },
        { status: 404 },
      );
    }

    const validCourseIds = cartRows.rows.map((row) => row.course_id);
    const ownedCourseIds = await getOwnedCourseIds(
      session.user_id,
      validCourseIds,
    );
    if (ownedCourseIds.size > 0) {
      console.warn("PAYMENT ERROR: Cart contains an already-owned course", {
        userId: session.user_id,
        ownedCourseCount: ownedCourseIds.size,
      });
      return NextResponse.json(
        {
          error: "شما قبلاً این دوره را خریداری کرده‌اید.",
          code: "COURSE_ALREADY_OWNED",
        },
        { status: 409 },
      );
    }

    // ── STEP 4: Org-based discounts ───────────────────────────────────────────
    // Automatic, quantity, and manual discounts historically stack in order.
    let appliedDiscountCode: string | null = null;
    let manualDiscountPercent = 0;
    const innovationFundApplies =
      innovationFundEligibility.eligible &&
      cartRows.rows.some((row) => row.is_tavana);

    if (
      innovationFundApplies &&
      typeof discountCode === "string" &&
      discountCode.trim()
    ) {
      return NextResponse.json(
        {
          error:
            "برای این ثبت‌نام، یارانه ۷۲ درصدی صندوق نوآوری و شکوفایی اعمال شده و امکان استفاده هم‌زمان از کد تخفیف وجود ندارد.",
          code: "INNOVATION_FUND_COUPON_NOT_COMBINABLE",
        },
        { status: 409 },
      );
    }

    if (
      !innovationFundApplies &&
      discountCode &&
      typeof discountCode === "string"
    ) {
      let codeRow;
      try {
        codeRow = await db.query(
          `
          SELECT value, type
          FROM discount
          WHERE name = $1
            AND (expires_at IS NULL OR expires_at > NOW())
            AND (max_uses IS NULL OR uses_count < max_uses)
          LIMIT 1
          `,
          [discountCode.trim()],
        );
      } catch (err) {
        console.error("PAYMENT ERROR: Discount code query failed:", err);
        return NextResponse.json(
          { error: "Database error checking discount" },
          { status: 500 },
        );
      }

      if (codeRow.rows.length > 0) {
        const value = Number(codeRow.rows[0].value);
        if (Number.isSafeInteger(value) && value >= 0 && value <= 100) {
          manualDiscountPercent = value;
          appliedDiscountCode = discountCode.trim();
        }
      }
    }

    const pricing = calculateCartPricing({
      pricesTomans: cartRows.rows.map((row) => Number(row.price)),
      signupModel: cartRows.rows[0]?.signup_model ?? null,
      innovationFundEligible: innovationFundEligibility.eligible,
      tavanaCourseFlags: cartRows.rows.map((row) => row.is_tavana),
      manualDiscountPercent,
      withTax: withTax === true,
    });

    if (pricing.finalPayableTomans <= 0) {
      console.warn("PAYMENT ERROR: Cart total is zero after discounts");
      return NextResponse.json(
        { error: "Cart total is zero" },
        { status: 400 },
      );
    }

    // ── STEP 7: Snapshot cart ─────────────────────────────────────────────────
    // locked_courses_id requires migration 002; discount_code requires migration 003.
    try {
      const snapshot = await db.query(
        `
        UPDATE cart
        SET locked_courses_id = $4::uuid[],
            discount_code = $3,
            quoted_original_amount_rials = $5,
            quoted_automatic_discount_percent = $6,
            quoted_automatic_discount_amount_rials = $7,
            quoted_payable_amount_rials = $8,
            quoted_discount_source = $9,
            quoted_at = NOW()
        WHERE uuid = $1
          AND user_id = $2
          AND status = 'pending'
        `,
        [
          resNumber,
          session.user_id,
          appliedDiscountCode,
          validCourseIds,
          pricing.subtotalTomans * 10,
          pricing.automaticDiscountPercent,
          pricing.automaticDiscountAmountTomans * 10,
          pricing.amountRials,
          pricing.automaticDiscountSource === "innovation_fund_tavana"
            ? "innovation_fund"
            : pricing.automaticDiscountSource,
        ],
      );
      if (snapshot.rowCount !== 1) {
        throw new Error("Pending cart changed before payment snapshot");
      }
    } catch (err) {
      console.error(
        "PAYMENT ERROR: Cart snapshot UPDATE failed — are migrations 002 and 003 applied?",
        err,
      );
      return NextResponse.json(
        { error: "Database error snapshotting cart" },
        { status: 500 },
      );
    }
    // ── STEP 8: Call SEP gateway ──────────────────────────────────────────────
    const amountRials = pricing.amountRials;
    const terminalId = process.env.SEP_TERMINAL_ID;

    if (!terminalId) {
      console.error("PAYMENT ERROR: SEP_TERMINAL_ID env variable is not set");
      return NextResponse.json(
        { error: "Payment gateway not configured" },
        { status: 500 },
      );
    }

    // SEP_CALLBACK_URL must match EXACTLY the return URL registered for this
    // terminal in the Saman bank merchant portal. Even a single character
    // difference causes "آدرس سرور بازگشت نامعتبر است".
    const callbackResolution = resolveSepCallbackUrl(
      process.env.SEP_CALLBACK_URL,
      process.env.NODE_ENV,
    );
    if (!callbackResolution.ok) {
      console.error(
        "PAYMENT ERROR: SEP_CALLBACK_URL configuration is invalid:",
        callbackResolution.reason,
      );
      return NextResponse.json(
        {
          error: "Payment callback URL not configured",
          code: `SEP_CALLBACK_URL_${callbackResolution.reason.toUpperCase()}`,
        },
        { status: 500 },
      );
    }
    const callbackUrl = callbackResolution.url;

    const sepPayload = createSepTokenPayload({
      terminalId,
      amountRials,
      resNumber,
      callbackUrl,
      cellNumber: session.phone,
    });

    let data: Record<string, unknown>;
    try {
      const res = await fetch(SEP_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sepPayload),
      });
      data = await res.json();
    } catch (err) {
      console.error("PAYMENT ERROR: SEP gateway fetch failed:", err);
      return NextResponse.json(
        { error: "Payment gateway unreachable" },
        { status: 502 },
      );
    }

    if (data.token) {
      return NextResponse.json({
        redirectUrl: `${SEP_SEND_TOKEN_URL}?token=${data.token}`,
      });
    }

    // SEP returned a response but no token — log status/errorDesc from response.
    console.error(
      "PAYMENT ERROR: SEP gateway returned no token | status:",
      data.status,
      "| errorDesc:",
      data.errorDesc ?? data.errorDescription ?? "(none)",
    );
    return NextResponse.json(
      {
        error: "Payment gateway error",
        detail:
          data.errorDesc ?? data.errorDescription ?? data.status ?? "unknown",
      },
      { status: 502 },
    );
  } catch (err) {
    console.error("PAYMENT ERROR: Unhandled exception in payment route:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
