import { NextRequest, NextResponse } from "next/server";
import { resolvePublicImage } from "@/lib/server/publicImageFile";
import type { PublicImageKind } from "@/lib/publicImagePath";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function kindForPath(path: string[]): PublicImageKind {
  if (path[0] === "blog") return "blog";
  if (path[0] === "lms" && path[1] === "courses") return "lms-course";
  return "course";
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const source = `/uploads/${path.map(encodeURIComponent).join("/")}`;
  const image = await resolvePublicImage(source, kindForPath(path));

  const headers = new Headers({
    "Content-Type": image.contentType,
    "Content-Length": String(image.body.length),
    "X-Content-Type-Options": "nosniff",
    "X-Image-Result": image.fallbackReason ? "fallback" : "original",
    "Cache-Control": image.fallbackReason
      ? "no-store"
      : "public, max-age=86400, stale-while-revalidate=604800",
  });
  if (image.fallbackReason) {
    headers.set("X-Image-Fallback-Reason", image.fallbackReason);
  }

  return new NextResponse(new Uint8Array(image.body), { status: 200, headers });
}
