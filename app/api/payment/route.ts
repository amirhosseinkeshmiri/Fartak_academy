import { NextRequest, NextResponse } from "next/server";
import { db } from "@/utils/db";
import { getSession } from "@/data-layer/user/getSession";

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
    console.log("PAYMENT STEP 1: Authenticating user");
    const session = await getSession();
    if (!session) {
      console.warn("PAYMENT ERROR: No session — unauthorized");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.log("PAYMENT STEP 1: OK — user_id:", session.user_id);

    // ── STEP 2: Parse body ────────────────────────────────────────────────────
    console.log("PAYMENT STEP 2: Parsing request body");
    const body = await request.json();
    const { resNumber, discountCode, withTax } = body;

    if (!resNumber) {
      console.warn("PAYMENT ERROR: Missing resNumber in body");
      return NextResponse.json({ error: "Cart ID is required" }, { status: 400 });
    }
    console.log("PAYMENT STEP 2: OK — resNumber:", resNumber, "| discountCode:", discountCode ?? "(none)", "| withTax:", withTax ?? false);

    // ── STEP 3: Load cart ─────────────────────────────────────────────────────
    console.log("PAYMENT STEP 3: Loading cart from DB");
    let cartRows;
    try {
      cartRows = await db.query(
        `
        SELECT
          c.price,
          c.status AS course_status,
          ui.signup_model
        FROM cart ca
        CROSS JOIN LATERAL unnest(ca.courses_id) AS course_id
        JOIN courses c ON c.id = course_id
        LEFT JOIN users_info ui ON ui.user_id = ca.user_id
        WHERE ca.uuid = $1
          AND ca.user_id = $2
          AND ca.status = 'pending'
        `,
        [resNumber, session.user_id]
      );
    } catch (err) {
      console.error("PAYMENT ERROR: Cart query failed:", err);
      return NextResponse.json({ error: "Database error loading cart" }, { status: 500 });
    }

    if (cartRows.rows.length === 0) {
      console.warn("PAYMENT ERROR: Cart not found or already processed — resNumber:", resNumber);
      return NextResponse.json(
        { error: "Cart not found or already processed" },
        { status: 404 }
      );
    }
    console.log("PAYMENT STEP 3: OK — courses in cart:", cartRows.rows.length);

    // ── STEP 4: Org-based discounts ───────────────────────────────────────────
    console.log("PAYMENT STEP 4: Applying org discounts");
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
    console.log("PAYMENT STEP 4: OK — priceAfterOrgDiscount:", priceAfterOrgDiscount);

    // ── STEP 5: Quantity discount ─────────────────────────────────────────────
    console.log("PAYMENT STEP 5: Applying quantity discount");
    const courseCount = cartRows.rows.length;
    const qtyPct = quantityDiscountPercent(courseCount);
    const qtyDiscountAmount = (priceAfterOrgDiscount * qtyPct) / 100;
    let totalTomans = priceAfterOrgDiscount - qtyDiscountAmount;
    console.log("PAYMENT STEP 5: OK — qtyPct:", qtyPct, "| totalTomans after qty discount:", totalTomans);

    // ── STEP 6: Discount code ─────────────────────────────────────────────────
    let appliedDiscountCode: string | null = null;

    if (discountCode && typeof discountCode === "string") {
      console.log("PAYMENT STEP 6: Checking discount code:", discountCode);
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
          [discountCode.trim()]
        );
      } catch (err) {
        console.error("PAYMENT ERROR: Discount code query failed:", err);
        return NextResponse.json({ error: "Database error checking discount" }, { status: 500 });
      }

      if (codeRow.rows.length > 0) {
        const { value } = codeRow.rows[0];
        const codeDiscount = Math.min((totalTomans * value) / 100, totalTomans);
        totalTomans = Math.max(totalTomans - codeDiscount, 0);
        appliedDiscountCode = discountCode.trim();
        console.log("PAYMENT STEP 6: OK — discount code applied:", appliedDiscountCode, "| value:", value, "% | totalTomans now:", totalTomans);
      } else {
        console.log("PAYMENT STEP 6: Discount code not valid or expired — skipped");
      }
    } else {
      console.log("PAYMENT STEP 6: No discount code provided — skipped");
    }

    // ── STEP 6.5: Tax ────────────────────────────────────────────────────────
    if (withTax === true) {
      totalTomans = totalTomans * 1.10;
      console.log("PAYMENT STEP 6.5: Tax applied (10%) — totalTomans now:", totalTomans);
    }

    if (totalTomans <= 0) {
      console.warn("PAYMENT ERROR: Cart total is zero after discounts");
      return NextResponse.json({ error: "Cart total is zero" }, { status: 400 });
    }

    // ── STEP 7: Snapshot cart ─────────────────────────────────────────────────
    // locked_courses_id requires migration 002; discount_code requires migration 003.
    console.log("PAYMENT STEP 7: Snapshotting cart (requires migrations 002 + 003)");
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
        [resNumber, session.user_id, appliedDiscountCode]
      );
    } catch (err) {
      console.error(
        "PAYMENT ERROR: Cart snapshot UPDATE failed — are migrations 002 and 003 applied?",
        err
      );
      return NextResponse.json({ error: "Database error snapshotting cart" }, { status: 500 });
    }
    console.log("PAYMENT STEP 7: OK — cart snapshotted");

    // ── STEP 8: Call SEP gateway ──────────────────────────────────────────────
    const amountRials = Math.round(totalTomans * 10);
    const terminalId = process.env.SEP_TERMINAL_ID;

    if (!terminalId) {
      console.error("PAYMENT ERROR: SEP_TERMINAL_ID env variable is not set");
      return NextResponse.json({ error: "Payment gateway not configured" }, { status: 500 });
    }

    // SEP_CALLBACK_URL must match EXACTLY the return URL registered for this
    // terminal in the Saman bank merchant portal. Even a single character
    // difference causes "آدرس سرور بازگشت نامعتبر است".
    const callbackUrl = process.env.SEP_CALLBACK_URL;
    if (!callbackUrl) {
      console.error("PAYMENT ERROR: SEP_CALLBACK_URL env variable is not set");
      return NextResponse.json({ error: "Payment callback URL not configured" }, { status: 500 });
    }

    const sepPayload = {
      action: "token",
      TerminalId: terminalId,
      Amount: amountRials,
      ResNum: resNumber,
      RedirectUrl: callbackUrl,
      CellNumber: session.phone,
    };

    console.log("PAYMENT STEP 8: RedirectUrl being sent to SEP:", callbackUrl);

    console.log("PAYMENT STEP 8: Sending token request to SEP | Amount (Rials):", amountRials, "| TerminalId:", terminalId);

    let data: Record<string, unknown>;
    try {
      const res = await fetch("https://sep.shaparak.ir/onlinepg/onlinepg", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sepPayload),
      });
      data = await res.json();
    } catch (err) {
      console.error("PAYMENT ERROR: SEP gateway fetch failed:", err);
      return NextResponse.json({ error: "Payment gateway unreachable" }, { status: 502 });
    }

    console.log("PAYMENT STEP 8: SEP response:", JSON.stringify(data));

    if (data.token) {
      console.log("PAYMENT STEP 8: OK — token received, redirecting user");
      return NextResponse.json({
        redirectUrl: `https://sep.shaparak.ir/OnlinePG/SendToken?token=${data.token}`,
      });
    }

    // SEP returned a response but no token — log status/errorDesc from response.
    console.error(
      "PAYMENT ERROR: SEP gateway returned no token | status:", data.status,
      "| errorDesc:", data.errorDesc ?? data.errorDescription ?? "(none)"
    );
    return NextResponse.json(
      {
        error: "Payment gateway error",
        detail: data.errorDesc ?? data.errorDescription ?? data.status ?? "unknown",
      },
      { status: 502 }
    );
  } catch (err) {
    console.error("PAYMENT ERROR: Unhandled exception in payment route:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
