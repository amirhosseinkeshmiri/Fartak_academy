"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "react-toastify";
import { Button } from "@/components/ui/button";
import { getUser } from "@/data-layer/user/getUser";

type TavanaRegistrationButtonProps = {
  commerceCourseId: string | null;
  className?: string;
};

export function TavanaRegistrationButton({
  commerceCourseId,
  className,
}: TavanaRegistrationButtonProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const autoStarted = useRef(false);
  const [isPending, setIsPending] = useState(false);

  const register = useCallback(async () => {
    if (!commerceCourseId || isPending) return;

    setIsPending(true);
    try {
      const user = await getUser();
      if (!user) {
        router.push(`/login?url=${encodeURIComponent("/toana?register=1")}`);
        return;
      }

      if (!user.first_name) {
        toast.info("برای ادامه، ابتدا اطلاعات حساب خود را تکمیل کنید.");
        router.push(
          `/dashboard/profile?course=${encodeURIComponent("/toana?register=1")}`,
        );
        return;
      }

      const response = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ course: commerceCourseId }),
      });

      if (!response.ok) throw new Error("Unable to add Tavana to cart");

      toast.success("دوره توانا به سبد خرید اضافه شد.");
      router.push("/dashboard/cart");
    } catch {
      toast.error("افزودن دوره به سبد خرید انجام نشد. دوباره تلاش کنید.");
      setIsPending(false);
    }
  }, [commerceCourseId, isPending, router]);

  useEffect(() => {
    if (searchParams.get("register") !== "1" || autoStarted.current) return;
    autoStarted.current = true;
    void register();
  }, [register, searchParams]);

  return (
    <Button
      type="button"
      size="lg"
      disabled={!commerceCourseId || isPending}
      onClick={() => void register()}
      className={className}
    >
      {isPending ? <Loader2 className="animate-spin" /> : <ArrowLeft />}
      {commerceCourseId ? "ثبت نام دوره" : "ثبت نام به زودی"}
    </Button>
  );
}
