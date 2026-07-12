import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/utils/db";

export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  const redirectToReceipt = () =>
    NextResponse.redirect(new URL("/dashboard/receipt", request.url), 303);

  const text = await request.text();
  const body = Object.fromEntries(new URLSearchParams(text));

  cookieStore.set({
    name: "payment",
    value: JSON.stringify(body),
    path: "/",
  });

  const state = String(body.State);

  if (state === "OK") {
    const resnum = body.ResNum;
    const refnum = body.RefNum;

    if (!resnum || !refnum) {
      console.error("RECEIPT ERROR: Successful callback is missing ResNum or RefNum");
      return redirectToReceipt();
    }

    // Verify the transaction with the bank server-to-server.
    const verifyResponse = await fetch(
      "https://sep.shaparak.ir/verifyTxnRandomSessionkey/ipg/VerifyTransaction",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          RefNum: refnum,
          TerminalNumber: process.env.SEP_TERMINAL_ID,
        }),
      },
    );

    const verifyData = await verifyResponse.json();

    // Saman Bank returns ResultCode=0 for a verified, successful transaction.
    if (!verifyData || verifyData.ResultCode !== 0) {
      console.error("RECEIPT ERROR: SEP verification failed", {
        resnum,
        resultCode: verifyData?.ResultCode,
      });
      return redirectToReceipt();
    }

    // Atomically mark this RefNum as consumed.
    const client = await db.connect();
    let paymentWasProcessed = false;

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
        await client.query("ROLLBACK");
      } else {
        // Only update carts still in pending status — prevents double-processing.
        const updatedCartRes = await client.query(
          `
      UPDATE cart
      SET status = 'completed',
          pay = $1
      WHERE uuid = $2
        AND status = 'pending'
      RETURNING *
      `,
          [body.Amount, resnum],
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

            // Redeem the discount code now that payment is confirmed.
            // The atomic WHERE guard prevents exceeding max_uses if the code
            // was valid at payment-token time but since ran out.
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
          paymentWasProcessed = true;
        }
      }
    } catch (error) {
      await client.query("ROLLBACK");
      console.error("RECEIPT ERROR: Payment finalization transaction failed", {
        resnum,
        error,
      });
      throw error;
    } finally {
      client.release();
    }

    if (!paymentWasProcessed) return redirectToReceipt();
  }

  return redirectToReceipt();
}
