const PAYMENT_ERROR = "باز کردن درگاه پرداخت ممکن نشد. لطفاً بعداً دوباره تلاش کنید.";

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

    const data = res.headers.get("content-type")?.includes("application/json")
      ? await res.json().catch(() => null)
      : null;

    if (res.ok && typeof data?.redirectUrl === "string" && data.redirectUrl) {
      window.location.href = data.redirectUrl;
      return { ok: true };
    }

    if (res.status === 401) {
      return { ok: false, error: "برای پرداخت دوباره وارد حساب کاربری شوید." };
    }

    return { ok: false, error: PAYMENT_ERROR };
  } catch (err) {
    console.error("SendPayment fetch failed:", err);
    return { ok: false, error: "اتصال به سرور برقرار نشد" };
  }
}
