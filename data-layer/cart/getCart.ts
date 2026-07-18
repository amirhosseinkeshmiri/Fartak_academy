import { cartType } from "@/features/dashboard/cart/cartType";
import { parseCartResponse } from "@/lib/cartContract";

export async function getCart() {
  const response = await fetch("/api/cart", {
    credentials: "same-origin",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  return parseCartResponse<cartType>(response.status, body);
}
