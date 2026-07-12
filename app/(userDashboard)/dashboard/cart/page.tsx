"use client";
import { useEffect, useState } from "react";
import { cartType } from "@/features/dashboard/cart/cartType";
import { SendPayment } from "@/data-layer/payment/SendPayment";
import { getUser } from "@/data-layer/user/getUser";
import { getCart } from "@/data-layer/cart/getCart";
import { UserInfoPayload } from "@/types/userInfo";
import { CartContainer } from "@/features/dashboard/cart/components/CartContainer";
import { CartLoading } from "@/features/dashboard/cart/components/CartLoading";
import { EmptyCart } from "@/features/dashboard/cart/components/EmptyCart";
import { toast } from "react-toastify";

const PAGE_TITLE = "پنل کاربری | سبد خرید";

export default function CartPage() {
  const [user, setUser] = useState<UserInfoPayload | null>(null);
  const [cart, setCart] = useState<cartType[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = PAGE_TITLE;
  }, []);

  useEffect(() => {
    const fetchUser = async () => {
      const userData = await getUser();
      setUser(userData);
    };
    fetchUser();
  }, []);

  useEffect(() => {
    if (!user) return;
    const fetchCart = async () => {
      try {
        const data = await getCart();
        setCart(data.res);
      } finally {
        setLoading(false);
      }
    };
    fetchCart();
  }, [user]);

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

  if (loading) return <CartLoading />;
  if (cart.length === 0) return <EmptyCart />;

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
        />
      ))}
    </div>
  );
}
