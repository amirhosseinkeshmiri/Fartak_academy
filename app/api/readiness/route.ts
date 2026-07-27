import { NextResponse } from "next/server";
import { db } from "@/utils/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const readinessQuery = {
      text: "SELECT 1",
      query_timeout: 3_000,
    };
    // node-postgres supports per-query timeouts at runtime, while QueryConfig
    // in the current @types/pg release does not expose that established field.
    await db.query(readinessQuery as { text: string });
    return NextResponse.json(
      { status: "ready" },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  } catch {
    return NextResponse.json(
      { status: "unavailable" },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  }
}
