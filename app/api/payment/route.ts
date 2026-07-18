import { NextRequest, NextResponse } from "next/server";
import { db } from "@/utils/db";
import { getSession } from "@/data-layer/user/getSession";
import {
  createSepTokenPayload,
  SEP_SEND_TOKEN_URL,
  SEP_TOKEN_URL,
} from "@/lib/sepPayment";

// Returns the quantity-based discount percentage for a given course count.
function quantityDiscountPercent(count: number): number {
  if (count >= 4) return 15;
  if (count === 3) return 10;
  if (count === 2) return 5;
  return 0;
}

export async function POST(request: NextRequest) {
  try {
    // ── STEP 1: Authenticate ──────────────────────────────────────────────────
    const session = await getSession();
    if (!session) {
      console.warn("PAYMENT ERROR: No session — unauthorized");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
      cartRows = await db.query(
        `
        SELECT
          course_id,
          c.id AS resolved_course_id,
          c.price::float8 AS price,
          c.status AS course_status,
          ui.signup_model
        FROM cart ca
        CROSS JOIN LATERAL unnest(ca.courses_id) AS course_id
        LEFT JOIN courses c ON c.id = course_id
        LEFT JOIN users_info ui ON ui.user_id = ca.user_id
        WHERE ca.uuid = $1
          AND ca.user_id = $2
          AND ca.status = 'pending'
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

    if (cartRows.rows.some((row) => !row.resolved_course_id)) {
      console.error(
        "PAYMENT ERROR: Cart references a course that no longer exists",
      );
      return NextResponse.json(
        { error: "Cart contains an unavailable course" },
        { status: 409 },
      );
    }
    // ── STEP 4: Org-based discounts ───────────────────────────────────────────
    let priceAfterOrgDiscount = 0;
    for (const row of cartRows.rows) {
      const price: number = row.price;
      let orgDiscount = 0;
      if (row.course_status === "soon") {
        if (row.signup_model === "مرکز رشد، پیش رشد، کوآپ") {
          orgDiscount = (price * 80) / 100;
        } else if (row.signup_model === "شرکت های اراضی و استیجاری") {
          orgDiscount = (price * 50) / 100;
        }
      }
      priceAfterOrgDiscount += price - orgDiscount;
    }
    // ── STEP 5: Quantity discount ─────────────────────────────────────────────
    const courseCount = cartRows.rows.length;
    const qtyPct = quantityDiscountPercent(courseCount);
    const qtyDiscountAmount = (priceAfterOrgDiscount * qtyPct) / 100;
    let totalTomans = priceAfterOrgDiscount - qtyDiscountAmount;
    // ── STEP 6: Discount code ─────────────────────────────────────────────────
    let appliedDiscountCode: string | null = null;

    if (discountCode && typeof discountCode === "string") {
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
        const { value } = codeRow.rows[0];
        const codeDiscount = Math.min((totalTomans * value) / 100, totalTomans);
        totalTomans = Math.max(totalTomans - codeDiscount, 0);
        appliedDiscountCode = discountCode.trim();
      }
    }

    // ── STEP 6.5: Tax ────────────────────────────────────────────────────────
    if (withTax === true) {
      totalTomans = totalTomans * 1.1;
    }

    if (totalTomans <= 0) {
      console.warn("PAYMENT ERROR: Cart total is zero after discounts");
      return NextResponse.json(
        { error: "Cart total is zero" },
        { status: 400 },
      );
    }

    // ── STEP 7: Snapshot cart ─────────────────────────────────────────────────
    // locked_courses_id requires migration 002; discount_code requires migration 003.
    try {
      await db.query(
        `
        UPDATE cart
        SET locked_courses_id = courses_id,
            discount_code = $3
        WHERE uuid = $1
          AND user_id = $2
          AND status = 'pending'
        `,
        [resNumber, session.user_id, appliedDiscountCode],
      );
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
    const amountRials = Math.round(totalTomans * 10);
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
    const callbackUrl = process.env.SEP_CALLBACK_URL;
    if (!callbackUrl) {
      console.error("PAYMENT ERROR: SEP_CALLBACK_URL env variable is not set");
      return NextResponse.json(
        { error: "Payment callback URL not configured" },
        { status: 500 },
      );
    }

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
