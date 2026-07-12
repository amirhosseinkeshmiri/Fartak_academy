import { NextRequest, NextResponse } from "next/server";
import { getLmsCourses } from "@/data-layer/lms/courses/getLmsCourses";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const limit  = Math.min(parseInt(searchParams.get("limit")  ?? "20", 10), 100);
  const offset = Math.max(parseInt(searchParams.get("offset") ?? "0",  10), 0);
  const status = (searchParams.get("status") ?? "published") as "published" | "draft" | "archived";

  const result = await getLmsCourses({ status, limit, offset });

  return NextResponse.json(result, { status: result.status });
}
