import { NextResponse } from "next/server";
import { db } from "@/utils/db";
import { getSession } from "@/data-layer/user/getSession";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await db.query(
      `SELECT get_user_info($1) AS data`,
      [session.user_id]
    );

    const data = result.rows[0]?.data;

    if (!data) {
      return NextResponse.json({ success: false, message: "User not found" }, { status: 200 });
    }

    return NextResponse.json({ success: true, user: data }, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();

    const age = parseInt(body.age, 10);
    if (isNaN(age) || age < 18 || age > 120) {
      return NextResponse.json({ success: false, message: "سن نامعتبر است" }, { status: 400 });
    }

    let finalNationalCode = String(body.national_code ?? "");
    if (finalNationalCode.length < 10) {
      finalNationalCode = finalNationalCode.padStart(10, "0");
    }

    const companyName    = body.company_name?.trim()    || null;
    const companyNameEn  = body.company_name_en?.trim() || null;
    const signupModel    = body.signup_model?.trim()    || null;
    const gender         = body.gender?.trim()          || null;

    const result = await db.query(
      `SELECT insert_user_info($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) AS data`,
      [
        session.user_id,    // $1  always from JWT
        body.first_name,    // $2
        body.last_name,     // $3
        body.first_name_en, // $4
        body.last_name_en,  // $5
        age,                // $6  validated integer
        session.phone,      // $7  from JWT
        companyName,        // $8
        companyNameEn,      // $9
        finalNationalCode,  // $10
        signupModel,        // $11
        gender,             // $12
      ]
    );

    return NextResponse.json({ res: result.rows[0]?.data }, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
