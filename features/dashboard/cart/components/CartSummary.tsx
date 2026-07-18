import React, { useRef, useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { cartType } from "@/features/dashboard/cart/cartType";
import { UserInfoPayload } from "@/types/userInfo";
import { discountChecker } from "@/data-layer/cart/discountChecker";

interface CartSummaryProps {
  cartItem: cartType;
  onCheckout: (discountCode?: string, withTax?: boolean) => void;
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

// Mirrors server-side logic in /api/payment route.
function getQuantityDiscountPercent(count: number): number {
  if (count >= 4) return 15;
  if (count === 3) return 10;
  if (count === 2) return 5;
  return 0;
}

export function CartSummary({
  cartItem,
  onCheckout,
  user,
  setCart,
  checkoutBlocked,
}: CartSummaryProps) {
  const statusColor =
    STATUS_COLORS[cartItem.status as keyof typeof STATUS_COLORS] || "text-gray-600";
  const statusText =
    STATUS_TEXT[cartItem.status as keyof typeof STATUS_TEXT] || cartItem.status;

  const discountInputRef = useRef<HTMLInputElement | null>(null);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [appliedCode, setAppliedCode] = useState<string | undefined>(undefined);
  const [discountMessage, setDiscountMessage] = useState<string | null>(null);
  const [withTax, setWithTax] = useState(false);

  const courses = cartItem.courses ?? [];
  const courseCount = courses.length;

  // ── Step 1: Base total ────────────────────────────────────────────────────
  const baseTotal = courses.reduce((sum, c) => sum + c.price, 0);

  // ── Step 2: Org discount (per-course, signup_model based) ─────────────────
  let orgDiscountAmount = 0;
  courses.forEach((course) => {
    if (course.status === "soon") {
      if (user.signup_model === "مرکز رشد، پیش رشد، کوآپ") {
        orgDiscountAmount += (course.price * 80) / 100;
      } else if (user.signup_model === "شرکت های اراضی و استیجاری") {
        orgDiscountAmount += (course.price * 50) / 100;
      }
    }
  });
  const priceAfterOrg = Math.max(baseTotal - orgDiscountAmount, 0);

  // ── Step 3: Quantity discount (2→5%, 3→10%, 4+→15%) ─────────────────────
  const qtyPct = getQuantityDiscountPercent(courseCount);
  const qtyDiscountAmount = (priceAfterOrg * qtyPct) / 100;
  const priceAfterQty = Math.max(priceAfterOrg - qtyDiscountAmount, 0);

  // ── Step 4: Discount code ─────────────────────────────────────────────────
  const codeDiscountAmount =
    discountPercent > 0
      ? Math.min((priceAfterQty * discountPercent) / 100, priceAfterQty)
      : 0;
  const priceAfterCode = Math.max(priceAfterQty - codeDiscountAmount, 0);

  // ── Step 5: Tax ───────────────────────────────────────────────────────────
  const taxAmount = withTax ? (priceAfterCode * 10) / 100 : 0;
  const finalPrice = priceAfterCode + taxAmount;

  // Keep cart state in sync so CartPage can read the final total.
  useEffect(() => {
    setCart((prev) =>
      prev.map((item) =>
        item.uuid === cartItem.uuid
          ? { ...item, total: finalPrice, discountCode: appliedCode }
          : item
      )
    );
  }, [finalPrice, appliedCode, cartItem.uuid, setCart]);

  const handleDiscountCode = async () => {
    const code = discountInputRef.current?.value?.trim();
    if (!code) return;

    const result = await discountChecker(code);
    if (!result.valid) {
      setDiscountPercent(0);
      setAppliedCode(undefined);
      setDiscountMessage("کد تخفیف نامعتبر است");
      return;
    }

    setDiscountPercent(result.discount.value);
    setAppliedCode(code);
    setDiscountMessage(`کد تخفیف ${result.discount.value}% اعمال شد`);
  };

  return (
    <>
      <hr className="mt-5" />

      <div className="mt-6 flex flex-col gap-2 p-4 border rounded-lg text-sm">
        <div className="flex justify-between">
          <span className="font-semibold">جمع کل:</span>
          <span>{baseTotal.toLocaleString()} تومان</span>
        </div>

        {orgDiscountAmount > 0 && (
          <div className="flex justify-between text-red-500">
            <span>تخفیف سازمانی:</span>
            <span>−{orgDiscountAmount.toLocaleString()} تومان</span>
          </div>
        )}

        {qtyPct > 0 && (
          <div className="flex justify-between text-red-500">
            <span>تخفیف تعداد دوره ({qtyPct}٪ — {courseCount} دوره):</span>
            <span>−{Math.round(qtyDiscountAmount).toLocaleString()} تومان</span>
          </div>
        )}

        {codeDiscountAmount > 0 && (
          <div className="flex justify-between text-red-500">
            <span>کد تخفیف ({discountPercent}٪):</span>
            <span>−{Math.round(codeDiscountAmount).toLocaleString()} تومان</span>
          </div>
        )}

        {withTax && (
          <div className="flex justify-between text-orange-500">
            <span>مالیات (۱۰٪):</span>
            <span>+{Math.round(taxAmount).toLocaleString()} تومان</span>
          </div>
        )}

        <hr />
        <div className="flex justify-between text-base font-bold text-green-600">
          <span>قابل پرداخت:</span>
          <span>{Math.round(finalPrice).toLocaleString()} تومان</span>
        </div>

        <p className={`text-xs ${statusColor}`}>وضعیت سفارش: {statusText}</p>
      </div>

      <div className="flex flex-col md:flex-row gap-2 mt-3 items-center">
        <p>کد تخفیف:</p>
        <input
          ref={discountInputRef}
          type="text"
          className="border-2 rounded px-2 py-1"
        />
        <Button onClick={handleDiscountCode}>بررسی</Button>
        {discountMessage && (
          <p className="text-sm text-blue-600">{discountMessage}</p>
        )}
      </div>

      <label className="flex items-center gap-2 mt-2">
        <input
          type="checkbox"
          checked={withTax}
          onChange={(e) => setWithTax(e.target.checked)}
        />
        افزودن مالیات (۱۰٪)
      </label>

      {cartItem.status === "pending" && (
        <div className="mt-4">
          <Button
            className="w-full text-lg h-12"
            onClick={() => onCheckout(appliedCode, withTax)}
            disabled={checkoutBlocked}
          >
            {checkoutBlocked ? "پرداخت تا بررسی سبد غیرفعال است" : "پرداخت"}
          </Button>
        </div>
      )}
    </>
  );
}
