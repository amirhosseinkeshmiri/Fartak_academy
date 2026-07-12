"use server";

import { getSession } from "./getSession";

export async function getUserPhone(): Promise<string | null> {
  const session = await getSession();
  return session?.phone ?? null;
}
