import { NextRequest, NextResponse } from "next/server";
import { db } from "@/utils/db";
import {
  createPaymentReceiptCookie,
  parsePaymentAmount,
  type PaymentReceiptCookie,
} from "@/lib/paymentReceipt";
import {
  createSepVerificationPayload,
  isSuccessfulSepVerification,
  SEP_VERIFY_URL,
} from "@/lib/sepPayment";

type ProcessedPayment = {
  cart_uuid: string;
  status: string | null;
  pay: string | number | null;
};

type PendingPaymentQuote = {
  quoted_payable_amount_rials: string | number | null;
};

export async function POST(request: NextRequest) {
  const redirectToReceipt = (receipt: PaymentReceiptCookie) => {
    const response = NextResponse.redirect(
      new URL("/dashboard/receipt", request.url),
      303,
    );
    response.cookies.set({
      name: "payment",
      value: JSON.stringify(receipt),
      path: "/",
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 15 * 60,
    });
    return response;
  };

  const text = await request.text();
  const body = Object.fromEntries(new URLSearchParams(text));
  const state = String(body.State);
  const resnum = body.ResNum;
  const refnum = body.RefNum;
  const amountRials = parsePaymentAmount(body.Amount);
  const failedReceipt = () =>
    redirectToReceipt(
      createPaymentReceiptCookie({
        success: false,
        callbackState: state,
        resNum: resnum,
      }),
    );

  if (state !== "OK") return failedReceipt();

  if (!resnum || !refnum || amountRials === null) {
    console.error(
      "RECEIPT ERROR: Successful callback is missing or has invalid required fields",
    );
    return failedReceipt();
  }

  const terminalId = process.env.SEP_TERMINAL_ID;
  if (!terminalId) {
    console.error("RECEIPT ERROR: SEP_TERMINAL_ID is not configured");
    return failedReceipt();
  }

  // A repeated callback for the same completed cart is an idempotent success.
  // A RefNum already associated with another cart is always rejected.
  try {
    const processed = await db.query<ProcessedPayment>(
      `
      SELECT
        pr.cart_uuid::text AS cart_uuid,
        ca.status,
        ca.pay
      FROM processed_refnums pr
      LEFT JOIN cart ca ON ca.uuid = pr.cart_uuid
      WHERE pr.ref_num = $1
      LIMIT 1
      `,
      [refnum],
    );
    const previous = processed.rows[0];

    if (previous) {
      const isCompletedReplay =
        previous.cart_uuid === resnum && previous.status === "completed";
      return redirectToReceipt(
        createPaymentReceiptCookie({
          success: isCompletedReplay,
          callbackState: state,
          resNum: resnum,
          amount: isCompletedReplay
            ? (parsePaymentAmount(previous.pay) ?? amountRials)
            : undefined,
        }),
      );
    }
  } catch (error) {
    console.error(
      "RECEIPT ERROR: Processed-payment lookup failed",
      error instanceof Error ? error.message : "unknown error",
    );
    return failedReceipt();
  }

  // Bind the callback amount to the quote snapshotted before SEP token issue.
  // Eligibility is deliberately not recalculated here: a later profile change
  // cannot alter an already-issued payment quote.
  let expectedAmountRials: number;
  try {
    const quote = await db.query<PendingPaymentQuote>(
      `SELECT quoted_payable_amount_rials
       FROM cart
       WHERE uuid = $1
         AND status = 'pending'
       LIMIT 1`,
      [resnum],
    );
    const parsedExpected = parsePaymentAmount(
      quote.rows[0]?.quoted_payable_amount_rials,
    );
    if (parsedExpected === null || parsedExpected !== amountRials) {
      console.error("RECEIPT ERROR: Callback amount does not match quote", {
        cartId: resnum,
        hasStoredQuote: parsedExpected !== null,
      });
      return failedReceipt();
    }
    expectedAmountRials = parsedExpected;
  } catch (error) {
    console.error("RECEIPT ERROR: Stored quote lookup failed", {
      databaseCode:
        typeof error === "object" && error !== null && "code" in error
          ? String(error.code)
          : undefined,
    });
    return failedReceipt();
  }

  // Preserve the established SEP verification request and success contract.
  let verifyData: Record<string, unknown>;
  try {
    const verifyResponse = await fetch(SEP_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(createSepVerificationPayload(refnum, terminalId)),
    });

    if (!verifyResponse.ok) {
      console.error("RECEIPT ERROR: SEP verification returned an HTTP error", {
        status: verifyResponse.status,
      });
      return failedReceipt();
    }

    verifyData = (await verifyResponse.json()) as Record<string, unknown>;
  } catch (error) {
    console.error(
      "RECEIPT ERROR: SEP verification request failed",
      error instanceof Error ? error.message : "unknown error",
    );
    return failedReceipt();
  }

  // Saman Bank returns ResultCode=0 for a verified, successful transaction.
  if (!isSuccessfulSepVerification(verifyData)) {
    console.error("RECEIPT ERROR: SEP verification failed", {
      resultCode: verifyData.ResultCode,
    });
    return failedReceipt();
  }

  let client;
  try {
    client = await db.connect();
  } catch (error) {
    console.error(
      "RECEIPT ERROR: Database connection failed",
      error instanceof Error ? error.message : "unknown error",
    );
    return failedReceipt();
  }
  let successAmount: number | null = null;

  try {
    await client.query("BEGIN");

    const refNumRecord = await client.query(
      `
      INSERT INTO processed_refnums (ref_num, cart_uuid)
      VALUES ($1, $2)
      ON CONFLICT (ref_num) DO NOTHING
      RETURNING ref_num
      `,
      [refnum, resnum],
    );

    if (refNumRecord.rows.length === 0) {
      // Handles two callbacks racing past the initial replay lookup.
      const replay = await client.query<ProcessedPayment>(
        `
        SELECT
          pr.cart_uuid::text AS cart_uuid,
          ca.status,
          ca.pay
        FROM processed_refnums pr
        LEFT JOIN cart ca ON ca.uuid = pr.cart_uuid
        WHERE pr.ref_num = $1
        LIMIT 1
        `,
        [refnum],
      );
      const previous = replay.rows[0];
      const isCompletedReplay =
        previous?.cart_uuid === resnum && previous.status === "completed";

      await client.query("ROLLBACK");
      if (isCompletedReplay) {
        successAmount = parsePaymentAmount(previous.pay) ?? amountRials;
      }
    } else {
      // Only update carts still in pending status - prevents double-processing.
      const updatedCartRes = await client.query(
        `
        UPDATE cart
        SET status = 'completed',
            pay = quoted_payable_amount_rials
        WHERE uuid = $2
          AND status = 'pending'
          AND quoted_payable_amount_rials = $1
        RETURNING *
        `,
        [expectedAmountRials, resnum],
      );
      const updatedCart = updatedCartRes.rows;

      if (!updatedCart.length) {
        await client.query("ROLLBACK");
      } else {
        for (const item of updatedCart) {
          const userId = item.user_id;

          // Enroll from the snapshot taken at payment-token time.
          const courseSource =
            Array.isArray(item.locked_courses_id) &&
            item.locked_courses_id.length > 0
              ? item.locked_courses_id
              : Array.isArray(item.courses_id)
                ? item.courses_id
                : [item.courses_id];

          for (const courseId of courseSource) {
            await client.query(
              `
              INSERT INTO enrollments (user_id, course_id)
              VALUES ($1, $2)
              ON CONFLICT (user_id, course_id) DO NOTHING
              `,
              [userId, courseId],
            );

            await client.query(
              `
              INSERT INTO lms_enrollments (user_id, course_id)
              SELECT $1, id
              FROM lms_courses
              WHERE commerce_course_id = $2
              ON CONFLICT (user_id, course_id) DO NOTHING
              `,
              [userId, courseId],
            );
          }

          // Redeem the discount exactly once after confirmed payment.
          if (item.discount_code) {
            await client.query(
              `
              UPDATE discount
              SET uses_count = uses_count + 1
              WHERE name = $1
                AND (max_uses IS NULL OR uses_count < max_uses)
              `,
              [item.discount_code],
            );
          }
        }

        await client.query("COMMIT");
        successAmount = expectedAmountRials;
      }
    }
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Keep the original transaction failure as the actionable error.
    }
    console.error(
      "RECEIPT ERROR: Payment finalization transaction failed",
      error instanceof Error ? error.message : "unknown error",
    );
  } finally {
    client.release();
  }

  return redirectToReceipt(
    createPaymentReceiptCookie({
      success: successAmount !== null,
      callbackState: state,
      resNum: resnum,
      amount: successAmount ?? undefined,
    }),
  );
}
