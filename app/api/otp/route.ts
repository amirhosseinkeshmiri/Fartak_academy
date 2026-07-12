import { NextResponse } from "next/server";
import { db } from "@/utils/db";
import { checkRateLimit } from "@/utils/rateLimiter";

export async function POST(req: Request) {
  try {
    const { phone_e164 } = await req.json();

    if (!phone_e164) {
      return NextResponse.json(
        { error: "Phone number is required" },
        { status: 400 }
      );
    }

    const { allowed, retryAfterMs } = checkRateLimit(`otp:${phone_e164}`);
    if (!allowed) {
      return NextResponse.json(
        { error: `Too many requests. Try again in ${Math.ceil(retryAfterMs / 60000)} minutes.` },
        { status: 429 }
      );
    }

    const melipayamakRes = await fetch(
      "https://console.melipayamak.com/api/send/otp/cb07ad5993544e21a3dced484ec43ca5",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: phone_e164 }),
      }
    );

    const result = await melipayamakRes.json();

    if (!melipayamakRes.ok) {
      return NextResponse.json({ error: "SMS provider error" }, { status: 500 });
    }

    const otp_code = result.code;
    if (!otp_code) {
      return NextResponse.json({ error: "SMS provider error" }, { status: 500 });
    }

    await db.query(`SELECT create_otp($1, $2, $3)`, [phone_e164, otp_code, "2 minutes"]);

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
