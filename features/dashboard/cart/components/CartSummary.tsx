import React, { useRef, useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { cartType } from "@/features/dashboard/cart/cartType";
import { UserInfoPayload } from "@/types/userInfo";
import { getCartPricing } from "@/data-layer/cart/getCartPricing";

interface CartSummaryProps {
  cartItem: cartType;
  onCheckout: (discountCode?: string, withTax?: boolean) => Promise<void>;
  user: UserInfoPayload;
  setCart: React.Dispatch<React.SetStateAction<cartType[]>>;
  checkoutBlocked: boolean;
}

const STATUS_TEXT = {
  pending: "در انتظار پرداخت",
  completed: "پرداخت شده",
} as const;

const STATUS_COLORS = {
  pending: "text-yellow-600",
  completed: "text-green-600",
} as const;

export function CartSummary({
  cartItem,
  onCheckout,
  setCart,
  checkoutBlocked,
}: CartSummaryProps) {
  const statusColor =
    STATUS_COLORS[cartItem.status as keyof typeof STATUS_COLORS] ||
    "text-gray-600";
  const statusText =
    STATUS_TEXT[cartItem.status as keyof typeof STATUS_TEXT] || cartItem.status;

  const discountInputRef = useRef<HTMLInputElement | null>(null);
  const [pricing, setPricing] = useState(cartItem.pricing);
  const [appliedCode, setAppliedCode] = useState<string | undefined>(undefined);
  const [discountMessage, setDiscountMessage] = useState<string | null>(null);
  const [withTax, setWithTax] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const checkoutInFlight = useRef(false);

  const handleCheckout = async () => {
    if (checkoutBlocked || checkoutInFlight.current) return;
    checkoutInFlight.current = true;
    setIsCheckingOut(true);
    try {
      await onCheckout(appliedCode, withTax);
    } finally {
      checkoutInFlight.current = false;
      setIsCheckingOut(false);
    }
  };

  useEffect(() => {
    setPricing(cartItem.pricing);
    setAppliedCode(undefined);
    setDiscountMessage(null);
    setWithTax(false);
  }, [cartItem.pricing]);

  // Keep cart state in sync so CartPage can read the final total.
  useEffect(() => {
    setCart((prev) =>
      prev.map((item) =>
        item.uuid === cartItem.uuid
          ? {
              ...item,
              total: pricing.finalPayableTomans,
              discountCode: appliedCode,
            }
          : item,
      ),
    );
  }, [pricing.finalPayableTomans, appliedCode, cartItem.uuid, setCart]);

  const handleDiscountCode = async () => {
    const code = discountInputRef.current?.value?.trim();
    if (!code) return;

    const result = await getCartPricing(cartItem.uuid, code, withTax);
    setPricing(result.pricing);
    if (!result.discountCodeValid) {
      setAppliedCode(undefined);
      setDiscountMessage(result.discountCodeMessage ?? "کد تخفیف نامعتبر است");
      return;
    }

    setAppliedCode(result.appliedDiscountCode);
    setDiscountMessage(
      `کد تخفیف ${result.pricing.manualDiscountPercent}% اعمال شد`,
    );
  };

  const handleTaxChange = async (checked: boolean) => {
    setWithTax(checked);
    const result = await getCartPricing(cartItem.uuid, appliedCode, checked);
    setPricing(result.pricing);
    if (appliedCode && !result.discountCodeValid) {
      setAppliedCode(undefined);
      setDiscountMessage("کد تخفیف دیگر معتبر نیست");
    }
  };

  const automaticDiscountLabel =
    pricing.automaticDiscountSource === "growth_center"
      ? "تخفیف ۸۰ درصدی مرکز رشد اعمال شد"
      : pricing.automaticDiscountSource === "arrazi_companies"
        ? "تخفیف ۵۰ درصدی شرکت‌های اراضی اعمال شد"
        : pricing.automaticDiscountSource === "innovation_fund_tavana"
          ? "یارانه صندوق نوآوری و شکوفایی: ۷۲٪ — شما ۲۸٪ هزینه اصلی دوره توانا را می‌پردازید"
          : null;

  return (
    <>
      <hr className="mt-5" />

      <div className="mt-6 flex flex-col gap-2 p-4 border rounded-lg text-sm">
        <div className="flex justify-between">
          <span className="font-semibold">جمع کل:</span>
          <span>{pricing.subtotalTomans.toLocaleString()} تومان</span>
        </div>

        {automaticDiscountLabel && (
          <div className="text-green-700">
            <span>{automaticDiscountLabel}</span>
          </div>
        )}

        {pricing.automaticDiscountAmountTomans > 0 && (
          <div className="flex justify-between text-red-500">
            <span>
              تخفیف نوع ثبت‌نام ({pricing.automaticDiscountPercent}٪):
            </span>
            <span>
              −{pricing.automaticDiscountAmountTomans.toLocaleString()} تومان
            </span>
          </div>
        )}

        {pricing.quantityDiscountPercent > 0 && (
          <div className="flex justify-between text-red-500">
            <span>
              تخفیف تعداد دوره ({pricing.quantityDiscountPercent}٪ —{" "}
              {cartItem.courses.length} دوره):
            </span>
            <span>
              −{pricing.quantityDiscountAmountTomans.toLocaleString()} تومان
            </span>
          </div>
        )}

        {pricing.manualDiscountAmountTomans > 0 && (
          <div className="flex justify-between text-red-500">
            <span>کد تخفیف ({pricing.manualDiscountPercent}٪):</span>
            <span>
              −{pricing.manualDiscountAmountTomans.toLocaleString()} تومان
            </span>
          </div>
        )}

        {withTax && (
          <div className="flex justify-between text-orange-500">
            <span>مالیات (۱۰٪):</span>
            <span>+{pricing.taxAmountTomans.toLocaleString()} تومان</span>
          </div>
        )}

        <hr />
        <div className="flex justify-between text-base font-bold text-green-600">
          <span>قابل پرداخت:</span>
          <span>{pricing.finalPayableTomans.toLocaleString()} تومان</span>
        </div>

        <p className={`text-xs ${statusColor}`}>وضعیت سفارش: {statusText}</p>
      </div>

      <div className="flex flex-col md:flex-row gap-2 mt-3 items-center">
        <p>کد تخفیف:</p>
        <input
          ref={discountInputRef}
          type="text"
          className="border-2 rounded px-2 py-1"
          disabled={pricing.couponBlockedByAutomaticDiscount}
        />
        <Button
          onClick={handleDiscountCode}
          disabled={pricing.couponBlockedByAutomaticDiscount}
        >
          بررسی
        </Button>
        {pricing.couponBlockedByAutomaticDiscount && !discountMessage && (
          <p className="text-sm text-blue-700">
            این یارانه با کد تخفیف هم‌زمان قابل استفاده نیست.
          </p>
        )}
        {discountMessage && (
          <p className="text-sm text-blue-600">{discountMessage}</p>
        )}
      </div>

      <label className="flex items-center gap-2 mt-2">
        <input
          type="checkbox"
          checked={withTax}
          onChange={(e) => void handleTaxChange(e.target.checked)}
        />
        افزودن مالیات (۱۰٪)
      </label>

      {cartItem.status === "pending" && (
        <div className="mt-4">
          <Button
            className="w-full text-lg h-12"
            onClick={handleCheckout}
            disabled={checkoutBlocked || isCheckingOut}
            aria-busy={isCheckingOut}
          >
            {checkoutBlocked
              ? "پرداخت تا بررسی سبد غیرفعال است"
              : isCheckingOut
                ? "در حال اتصال به درگاه…"
                : "پرداخت"}
          </Button>
        </div>
      )}
    </>
  );
}
