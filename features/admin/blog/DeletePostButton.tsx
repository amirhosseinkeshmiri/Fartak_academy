"use client";

import { adminDeletePost } from "@/data-layer/admin/adminBlog";
import { ConfirmSubmitButton } from "@/features/admin/ui/ConfirmSubmitButton";

export function DeletePostButton({
  postId,
  postTitle,
}: {
  postId: string;
  postTitle: string;
}) {
  return (
    <form action={adminDeletePost.bind(null, postId)}>
      <ConfirmSubmitButton
        size="sm"
        variant="destructive"
        confirmation={`آیا از حذف مقاله "${postTitle}" مطمئنید؟`}
        pendingLabel="در حال حذف..."
      >
        حذف
      </ConfirmSubmitButton>
    </form>
  );
}
