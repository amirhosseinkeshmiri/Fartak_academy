"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { cartType } from "@/features/dashboard/cart/cartType";
import { SendPayment } from "@/data-layer/payment/SendPayment";
import { getUser } from "@/data-layer/user/getUser";
import { getCart } from "@/data-layer/cart/getCart";
import { UserInfoPayload } from "@/types/userInfo";
import { CartContainer } from "@/features/dashboard/cart/components/CartContainer";
import { CartLoading } from "@/features/dashboard/cart/components/CartLoading";
import { EmptyCart } from "@/features/dashboard/cart/components/EmptyCart";
import { toast } from "react-toastify";
import {
  CartLoadError,
  frontendUnavailableCourseIds,
  type CartResponseState,
} from "@/lib/cartContract";
import { AlertTriangle, LogIn, RefreshCw } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const PAGE_TITLE = "پنل کاربری | سبد خرید";

export default function CartPage() {
  const searchParams = useSearchParams();
  const [user, setUser] = useState<UserInfoPayload | null>(null);
  const [cart, setCart] = useState<cartType[]>([]);
  const [state, setState] = useState<
    CartResponseState | "loading" | "authentication" | "error"
  >("loading");
  const [unavailableCourseIds, setUnavailableCourseIds] = useState<string[]>(
    [],
  );
  const [requestId, setRequestId] = useState<string>();

  useEffect(() => {
    document.title = PAGE_TITLE;
  }, []);

  useEffect(() => {
    const checkout = searchParams.get("checkout");
    if (checkout === "toana-error") {
      const message = sessionStorage.getItem("tavana-checkout-error");
      sessionStorage.removeItem("tavana-checkout-error");
      toast.error(
        message ??
          "شروع خودکار پرداخت انجام نشد. می‌توانید پرداخت را از همین صفحه ادامه دهید.",
      );
    } else if (checkout === "toana-enrollment-error") {
      toast.error(
        "خرید قبلی شما ثبت شده، اما دسترسی آموزشی آماده نیست. لطفاً با پشتیبانی تماس بگیرید.",
      );
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const [cartResult, userData] = await Promise.all([
          getCart(),
          getUser(),
        ]);
        if (!active) return;
        if (!userData) {
          setCart([]);
          setUnavailableCourseIds([]);
          setState("authentication");
          return;
        }
        setUser(userData);
        setCart(cartResult.res);
        const nextUnavailableCourseIds = frontendUnavailableCourseIds(
          cartResult.status,
          cartResult.unavailableCourseIds,
        );
        setUnavailableCourseIds(nextUnavailableCourseIds);
        setRequestId(cartResult.requestId);
        setState(cartResult.status);
        console.info("cart_frontend_trace", {
          requestId: cartResult.requestId,
          parsedStatus: cartResult.status,
          parsedUnavailableCount: nextUnavailableCourseIds.length,
        });
      } catch (error) {
        if (!active) return;
        setCart([]);
        setUnavailableCourseIds([]);
        if (error instanceof CartLoadError) {
          setRequestId(error.requestId);
          setState(
            error.category === "authentication" ? "authentication" : "error",
          );
        } else {
          setState("error");
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, []);

  // discountCode is written into cart state by CartSummary when a code is applied.
  const handleCheckout = async (discountCode?: string, withTax?: boolean) => {
    if (cart.length === 0 || !user) return;
    const cartItem = cart[0];

    if (!cartItem.courses?.length) {
      toast.error("سبد خرید شما خالی است");
      return;
    }

    const result = await SendPayment(cart[0].uuid, discountCode, withTax);
    if (!result.ok) {
      toast.error(result.error);
    }
  };

  if (state === "loading") return <CartLoading />;

  if (state === "authentication") {
    return (
      <div className="h-[500px] flex flex-col gap-4 justify-center items-center text-center">
        <LogIn className="size-16 text-amber-600" />
        <h2 className="text-2xl font-bold">برای مشاهده سبد خرید وارد شوید</h2>
        <Button asChild>
          <Link href="/login?url=/dashboard/cart">ورود به حساب کاربری</Link>
        </Button>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="h-[500px] flex flex-col gap-4 justify-center items-center text-center">
        <AlertTriangle className="size-16 text-red-600" />
        <h2 className="text-2xl font-bold">بارگذاری سبد خرید انجام نشد</h2>
        <p className="text-muted-foreground">
          لطفاً دوباره تلاش کنید. اگر مشکل ادامه داشت، شناسه پیگیری را به
          پشتیبانی اعلام کنید.
        </p>
        {requestId && <code dir="ltr">{requestId}</code>}
        <Button onClick={() => window.location.reload()}>
          <RefreshCw />
          تلاش دوباره
        </Button>
      </div>
    );
  }

  if (state === "empty") return <EmptyCart />;

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6 text-center md:text-right">
        سبد خرید شما
      </h1>

      {cart.map((cartItem) => (
        <CartContainer
          key={cartItem.uuid}
          cartItem={cartItem}
          cart={cart}
          setCart={setCart}
          onCheckout={handleCheckout}
          user={user!}
          unavailableCourseIds={unavailableCourseIds}
        />
      ))}
    </div>
  );
}
