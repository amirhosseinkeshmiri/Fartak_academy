"use client";

import { Button } from "@/components/ui/button";
import { deleteDiscount } from "@/data-layer/admin/createDiscount";

export function DeleteDiscountButton({
  discountId,
  discountName,
}: {
  discountId: number;
  discountName: string;
}) {
  return (
    <form action={deleteDiscount.bind(null, discountId)}>
      <Button
        type="submit"
        size="sm"
        variant="outline"
        className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={(event) => {
          if (
            !confirm(
              `کد تخفیف «${discountName}» برای همیشه حذف شود؟ پس از حذف، مشتریان دیگر نمی‌توانند از این کد استفاده کنند.`,
            )
          ) {
            event.preventDefault();
          }
        }}
      >
        حذف
      </Button>
    </form>
  );
}
