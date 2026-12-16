import { cartType } from "@/features/dashboard/cart/cartType";
import { courseType } from "@/features/courses/types/course";
import React from "react";
import { CartItem } from "./CartItem";
import { CartSummary } from "./CartSummary";
import { UserInfoPayload } from "@/types/userInfo";

interface CartContainerProps {
  cartItem: cartType;
  cart: cartType[];
  setCart: React.Dispatch<React.SetStateAction<cartType[]>>;
  onCheckout: (discountCode?: string, withTax?: boolean) => Promise<void>;
  user: UserInfoPayload;
  unavailableCourseIds: string[];
}

export function CartContainer({
  cartItem,
  cart,
  setCart,
  onCheckout,
  user,
  unavailableCourseIds,
}: CartContainerProps) {
  const checkoutBlocked = unavailableCourseIds.length > 0;

  return (
    <div className="border rounded-lg p-4 mb-6 shadow-sm">
      {checkoutBlocked && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
        >
          <p className="font-semibold">
            {unavailableCourseIds.length.toLocaleString("fa-IR")} دوره موجود در
            سبد خرید دیگر در دسترس نیست.
          </p>
          <p className="mt-1 text-sm">
            دوره‌های موجود همچنان نمایش داده می‌شوند، اما تا بررسی پشتیبانی
            امکان پرداخت این سبد وجود ندارد.
          </p>
        </div>
      )}

      <div className="space-y-4">
        {cartItem.courses?.map((course: courseType) => (
          <CartItem
            key={course.id}
            course={course}
            cart={cart}
            setCart={setCart}
          />
        ))}
      </div>

      <CartSummary
        cartItem={cartItem}
        setCart={setCart}
        onCheckout={onCheckout}
        user={user}
        checkoutBlocked={checkoutBlocked}
      />
    </div>
  );
}
