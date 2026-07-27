"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCart } from "@/data-layer/cart/getCart";
import { SendPayment } from "@/data-layer/payment/SendPayment";

type Props = {
  attempt: string;
  commerceCourseId: string;
};

type ContinuationState = "starting" | "expired";

export function TavanaCheckoutContinuation({
  attempt,
  commerceCourseId,
}: Props) {
  const started = useRef(false);
  const [state, setState] = useState<ContinuationState>("starting");

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const attemptKey = `tavana-checkout-attempt:${attempt}`;
    if (sessionStorage.getItem(attemptKey) !== "pending") {
      setState("expired");
      return;
    }

    // Consume before the first request. Strict Mode, re-renders, and refreshes
    // can no longer start this payment attempt a second time.
    sessionStorage.removeItem(attemptKey);

    async function continueToPayment() {
      try {
        let cartResult = await getCart();
        let tavanaCart = cartResult.res.find((cart) =>
          cart.courses.some((course) => course.id === commerceCourseId),
        );

        if (!tavanaCart) {
          const addResponse = await fetch("/api/cart", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ course: commerceCourseId }),
          });
          if (!addResponse.ok) throw new Error("cart preparation failed");

          cartResult = await getCart();
          tavanaCart = cartResult.res.find((cart) =>
            cart.courses.some((course) => course.id === commerceCourseId),
          );
        }

        if (
          !tavanaCart ||
          tavanaCart.status !== "pending" ||
          tavanaCart.courses.length !== 1 ||
          cartResult.status !== "ready"
        ) {
          throw new Error("cart is not safe for automatic checkout");
        }

        const payment = await SendPayment(tavanaCart.uuid);
        if (!payment.ok) throw new Error("payment initiation failed");
      } catch {
        sessionStorage.setItem(
          "tavana-checkout-error",
          "شروع خودکار پرداخت انجام نشد. سبد خرید شما محفوظ است و می‌توانید پرداخت را به‌صورت دستی ادامه دهید.",
        );
        window.location.replace("/dashboard/cart?checkout=toana-error");
      }
    }

    void continueToPayment();
  }, [attempt, commerceCourseId]);

  if (state === "expired") {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-4 text-center">
        <AlertTriangle className="size-12 text-amber-600" aria-hidden="true" />
        <h1 className="text-xl font-bold">درخواست پرداخت منقضی شده است</h1>
        <p className="text-sm leading-7 text-muted-foreground">
          برای جلوگیری از پرداخت تکراری، این درخواست دوباره اجرا نمی‌شود.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button asChild>
            <Link href="/toana">
              <RefreshCw />
              شروع دوباره ثبت‌نام
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard/cart">مشاهده سبد خرید</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-4 text-center"
      aria-live="polite"
    >
      <Loader2 className="size-12 animate-spin text-primary" aria-hidden="true" />
      <h1 className="text-xl font-bold">در حال انتقال به درگاه پرداخت</h1>
      <p className="text-sm leading-7 text-muted-foreground">
        سبد خرید و مبلغ نهایی در سرور بررسی می‌شود. لطفاً این صفحه را نبندید.
      </p>
    </div>
  );
}
