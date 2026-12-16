"use client";

import { Button } from "@/components/ui/button";
import {
  adminSetReviewStatusAction,
  adminDeleteReviewAction,
} from "@/data-layer/admin/adminBlog";

export function ReviewModeration({
  reviewId,
  status,
}: {
  reviewId: string;
  status: string;
}) {
  return (
    <div className="flex gap-2">
      {status !== "approved" && (
        <form action={adminSetReviewStatusAction.bind(null, reviewId, "approved")}>
          <Button type="submit" size="sm">تأیید</Button>
        </form>
      )}
      {status !== "rejected" && (
        <form action={adminSetReviewStatusAction.bind(null, reviewId, "rejected")}>
          <Button type="submit" size="sm" variant="outline">رد</Button>
        </form>
      )}
      <form action={adminDeleteReviewAction.bind(null, reviewId)}>
        <Button
          type="submit"
          size="sm"
          variant="destructive"
          onClick={(e) => {
            if (!confirm("آیا از حذف این نظر مطمئنید؟")) e.preventDefault();
          }}
        >
          حذف
        </Button>
      </form>
    </div>
  );
}
