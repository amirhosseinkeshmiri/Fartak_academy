import { db } from "@/utils/db";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/data-layer/user/getSession";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await db.query(
      `SELECT get_pending_cart($1) AS data`,
      [session.user_id]
    );

    const data = result.rows[0]?.data;

    if (!data) {
      return NextResponse.json({ success: false, message: "Cart not found" }, { status: 200 });
    }

    return NextResponse.json({ success: true, res: data }, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();

    await db.query(
      `SELECT add_to_cart($1, $2)`,
      [session.user_id, body.course]
    );

    return NextResponse.json({ message: "success" }, { status: 200 });
  } catch {
    return NextResponse.json({ message: "failed" }, { status: 500 });
  }
}
