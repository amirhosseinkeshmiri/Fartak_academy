import { NextResponse } from "next/server";
import { db } from "@/utils/db";
import { checkRateLimit } from "@/utils/rateLimiter";
import { deliverOtp, isValidOtpPhone } from "@/lib/otpDelivery";
import { randomUUID } from "crypto";

export async function POST(req: Request) {
  const requestId = randomUUID();
  console.info("otp_request_trace", { requestId, stage: "request_received" });

  try {
    const { phone_e164 } = await req.json();

    if (!isValidOtpPhone(phone_e164)) {
      console.info("otp_request_trace", {
        requestId,
        stage: "validation_failed",
      });
      return NextResponse.json(
        { error: "Invalid phone number", requestId },
        { status: 400 },
      );
    }
    console.info("otp_request_trace", {
      requestId,
      stage: "validation_passed",
    });

    const { allowed, retryAfterMs } = checkRateLimit(`otp:${phone_e164}`);
    if (!allowed) {
      console.info("otp_request_trace", {
        requestId,
        stage: "rate_limited",
      });
      return NextResponse.json(
        {
          error: `Too many requests. Try again in ${Math.ceil(retryAfterMs / 60000)} minutes.`,
          requestId,
        },
        { status: 429 },
      );
    }

    const delivery = await deliverOtp({
      phone: phone_e164,
      providerToken: process.env.MELIPAYAMAK_OTP_TOKEN,
      fetchProvider: fetch,
      saveOtp: async (phone, otpCode) => {
        await db.query(`SELECT create_otp($1, $2, $3)`, [
          phone,
          otpCode,
          "2 minutes",
        ]);
      },
      onStage: (stage) => {
        console.info("otp_request_trace", { requestId, stage });
      },
    });

    if (!delivery.ok && delivery.reason === "missing_configuration") {
      console.error("otp_request_trace", {
        requestId,
        stage: "configuration_error",
        code: "MELIPAYAMAK_OTP_TOKEN_MISSING",
      });
      return NextResponse.json(
        {
          error: "SMS provider is not configured",
          code: "MELIPAYAMAK_OTP_TOKEN_MISSING",
          requestId,
        },
        { status: 500 },
      );
    }

    if (!delivery.ok) {
      console.error("otp_request_trace", {
        requestId,
        stage: "provider_error",
      });
      return NextResponse.json(
        { error: "SMS provider error", requestId },
        { status: 502 },
      );
    }

    console.info("otp_request_trace", {
      requestId,
      stage: "success_response",
    });
    return NextResponse.json({ success: true, requestId });
  } catch {
    console.error("otp_request_trace", {
      requestId,
      stage: "internal_error",
    });
    return NextResponse.json(
      { error: "Internal Server Error", requestId },
      { status: 500 },
    );
  }
}
