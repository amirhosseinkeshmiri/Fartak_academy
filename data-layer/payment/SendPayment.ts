export async function SendPayment(
  cartId: string,
  discountCode?: string,
  withTax?: boolean
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        resNumber: cartId,
        discountCode: discountCode ?? null,
        withTax: withTax ?? false,
      }),
    });

    const data = await res.json();

    if (data.redirectUrl) {
      window.location.href = data.redirectUrl;
      return { ok: true };
    }

    const errorMsg = data.error ?? "خطای ناشناخته در درگاه پرداخت";
    console.error("SendPayment error:", data);
    return { ok: false, error: errorMsg };
  } catch (err) {
    console.error("SendPayment fetch failed:", err);
    return { ok: false, error: "اتصال به سرور برقرار نشد" };
  }
}
