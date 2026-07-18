import { NextRequest, NextResponse } from "next/server";
import { resolvePublicImage } from "@/lib/server/publicImageFile";
import type { PublicImageKind } from "@/lib/publicImagePath";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KINDS = new Set<PublicImageKind>(["course", "lms-course", "blog"]);

export async function GET(request: NextRequest) {
  const kindValue = request.nextUrl.searchParams.get("kind");
  const kind = KINDS.has(kindValue as PublicImageKind)
    ? (kindValue as PublicImageKind)
    : "course";
  const source = request.nextUrl.searchParams.get("src");

  const image = await resolvePublicImage(source, kind);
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
