"use client";

import { deleteDiscount } from "@/data-layer/admin/createDiscount";
import { ConfirmSubmitButton } from "@/features/admin/ui/ConfirmSubmitButton";

export function DeleteDiscountButton({
  discountId,
  discountName,
}: {
  discountId: number;
  discountName: string;
}) {
  return (
    <form action={deleteDiscount.bind(null, discountId)}>
      <ConfirmSubmitButton
        size="sm"
        variant="outline"
        className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
        confirmation={`کد تخفیف «${discountName}» برای همیشه حذف شود؟ پس از حذف، مشتریان دیگر نمی‌توانند از این کد استفاده کنند.`}
        pendingLabel="در حال حذف..."
      >
        حذف
      </ConfirmSubmitButton>
    </form>
  );
}
