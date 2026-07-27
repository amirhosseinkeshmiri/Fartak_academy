"use client";

import { deleteDiscountAction } from "@/data-layer/admin/createDiscount";
import { ConfirmMutationForm } from "@/features/admin/ui/ConfirmMutationForm";

export function DeleteDiscountButton({
  discountId,
  discountName,
}: {
  discountId: number;
  discountName: string;
}) {
  return (
    <ConfirmMutationForm
      action={deleteDiscountAction.bind(null, discountId)}
      confirmation={`کد تخفیف «${discountName}» برای همیشه حذف شود؟ پس از حذف، مشتریان دیگر نمی‌توانند از این کد استفاده کنند.`}
      pendingLabel="در حال حذف..."
      buttonProps={{
        size: "sm",
        variant: "outline",
        className:
          "border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive",
      }}
    >
      حذف
    </ConfirmMutationForm>
  );
}
