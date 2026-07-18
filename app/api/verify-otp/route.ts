import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SignJWT } from "jose/jwt/sign";
import { db } from "@/utils/db";

const JWT_SECRET = process.env.JWT_SECRET!;

export async function POST(req: NextRequest) {
  const cookieStore = await cookies();
  const body = await req.json();

  try {
    const verifyRes = await db.query(
      `SELECT verify_otp($1, $2) AS data`,
      [body.phone, body.otp]
    );

    const verifyData = verifyRes.rows[0]?.data;

    if (verifyData?.success === false) {
      return NextResponse.json(
        { success: false, message: verifyData.message },
        { status: 400 }
      );
    }

    const userRes = await db.query(
      `
      INSERT INTO users (phone)
      VALUES ($1)
      ON CONFLICT (phone)
      DO UPDATE SET phone = EXCLUDED.phone
      RETURNING id, phone, role
      `,
      [body.phone]
    );

    const user = userRes.rows[0];

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User creation failed" },
        { status: 500 }
      );
    }

    const encoder = new TextEncoder();
    const token = await new SignJWT({
      user_id: user.id,
      phone: user.phone,
      role: user.role ?? "user",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("7d")
      .sign(encoder.encode(JWT_SECRET));

    cookieStore.set({
      name: "authtoken",
      value: token,
      httpOnly: true,
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
