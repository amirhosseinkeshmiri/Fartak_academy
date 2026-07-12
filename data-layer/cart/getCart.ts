export async function getCart() {
  const res = await fetch("/api/cart");
  if (!res.ok) throw new Error("Error fetching cart");
  return res.json();
}
