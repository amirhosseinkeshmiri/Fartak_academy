"use client";
import { Button } from "@/components/ui/button";
import { getUser } from "@/data-layer/user/getUser";
import { UserInfoPayload } from "@/types/userInfo";
import { usePathname, useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";

function AddToCartButton({ id }: { id: string }) {
  const [user, setuser] = useState<UserInfoPayload>();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const fetchUser = async () => {
      const user = await getUser();
      setuser(user ?? undefined);
    };
    fetchUser();
  }, []);

  const addToCart = async (courseId: string) => {
    if (!user?.first_name) {
      toast.error("لطفا اطلاعات خود را وارد کنید");
      router.push(`/dashboard/profile?course=${pathname}`);
      return;
    }

    await toast.promise(
      fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ course: courseId }),
      }).then((response) => {
        if (!response.ok) {
          throw new Error(`Add to cart failed with status ${response.status}`);
        }
        return response;
      }),
      {
        pending: "لطفا صبر کنید...",
        success: "به سبد خرید اضافه شد",
        error: "مشکلی رخ داده",
      }
    );
  };

  return (
    <Button
      size="lg"
      className="w-full sm:w-auto"
      onClick={() => addToCart(id)}
    >
      ثبت نام در دوره
    </Button>
  );
}

export default AddToCartButton;
