import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose/jwt/verify";

const JWT_SECRET = process.env.JWT_SECRET!;

async function verifyToken(token: string) {
  try {
    const encoder = new TextEncoder();
    const { payload } = await jwtVerify(token, encoder.encode(JWT_SECRET));
    return payload;
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const tokenCookie = request.cookies.get("authtoken");
  const token = tokenCookie?.value
    ? decodeURIComponent(tokenCookie.value)
    : null;

  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin")) {
    if (!token) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("url", pathname + request.nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }

    const payload = await verifyToken(token);
    if (!payload || (payload.role as string) !== "admin") {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }

    return NextResponse.next();
  }

  if (pathname.startsWith("/dashboard")) {
    if (!token) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("url", pathname + request.nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }

    const payload = await verifyToken(token);
    if (!payload) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("url", pathname + request.nextUrl.search);
      const response = NextResponse.redirect(loginUrl);
      response.cookies.delete("authtoken");
      return response;
    }

    return NextResponse.next();
  }

  // LMS teacher portal — requires teacher or admin role
  if (pathname.startsWith("/lms/teacher")) {
    if (!token) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("url", pathname + request.nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }

    const payload = await verifyToken(token);
    const role = payload?.role as string | undefined;
    if (!payload || (role !== "teacher" && role !== "admin")) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }

    return NextResponse.next();
  }

  // LMS mentor portal — requires mentor or admin role
  if (pathname.startsWith("/lms/mentor")) {
    if (!token) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("url", pathname + request.nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }

    const payload = await verifyToken(token);
    const role = payload?.role as string | undefined;
    if (!payload || (role !== "mentor" && role !== "admin")) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }

    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/lms/:path*"],
};
