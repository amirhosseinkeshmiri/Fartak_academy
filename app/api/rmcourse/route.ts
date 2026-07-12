import { NextRequest, NextResponse } from "next/server";
import { db } from "@/utils/db";
import { getSession } from "@/data-layer/user/getSession";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { cartId, courseId } = body;

    // Verify the cart belongs to the authenticated user before modifying it.
    const ownerCheck = await db.query(
      `SELECT 1 FROM cart WHERE uuid = $1 AND user_id = $2 LIMIT 1`,
      [cartId, session.user_id]
    );

    if (ownerCheck.rows.length === 0) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const result = await db.query(
      `SELECT remove_from_cart($1, $2) AS data`,
      [cartId, courseId]
    );

    return NextResponse.json(result.rows[0]?.data);
  } catch {
    return NextResponse.json({ message: "failed" }, { status: 500 });
  }
}
