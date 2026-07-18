"use server";
import { jwtVerify } from "jose/jwt/verify";
import { cookies } from "next/headers";

const JWT_SECRET = process.env.JWT_SECRET!;

export type SessionPayload = {
  user_id: string;
  phone: string;
  role: string;
};

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const tokenCookie = cookieStore.get("authtoken");
  const token = tokenCookie?.value
    ? decodeURIComponent(tokenCookie.value)
    : undefined;

  if (!token) return null;

  try {
    const encoder = new TextEncoder();
    const { payload } = await jwtVerify(token, encoder.encode(JWT_SECRET));
    return {
      user_id: payload.user_id as string,
      phone: payload.phone as string,
      role: (payload.role as string) ?? "user",
    };
  } catch {
    cookieStore.delete({ name: "authtoken", path: "/" });
    return null;
  }
}
