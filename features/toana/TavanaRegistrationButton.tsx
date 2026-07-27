"use client";

import { useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

type TavanaRegistrationButtonProps = {
  available: boolean;
  className?: string;
};

export function TavanaRegistrationButton({
  available,
  className,
}: TavanaRegistrationButtonProps) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  function register() {
    if (!available || isPending) return;
    setIsPending(true);
    const attempt = crypto.randomUUID();
    sessionStorage.setItem(`tavana-checkout-attempt:${attempt}`, "pending");
    router.push(
      `/dashboard/toana/checkout?register=1&attempt=${encodeURIComponent(attempt)}`,
    );
  }

  return (
    <Button
      type="button"
      size="lg"
      disabled={!available || isPending}
      onClick={register}
      className={className}
    >
      {isPending ? <Loader2 className="animate-spin" /> : <ArrowLeft />}
      ثبت‌نام دوره مقدماتی
    </Button>
  );
}
