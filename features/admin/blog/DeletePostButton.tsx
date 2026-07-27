"use client";

import { adminDeletePostAction } from "@/data-layer/admin/adminBlog";
import { ConfirmMutationForm } from "@/features/admin/ui/ConfirmMutationForm";

export function DeletePostButton({
  postId,
  postTitle,
}: {
  postId: string;
  postTitle: string;
}) {
  return (
    <ConfirmMutationForm
      action={adminDeletePostAction.bind(null, postId)}
      confirmation={`آیا از حذف مقاله "${postTitle}" مطمئنید؟`}
      pendingLabel="در حال حذف..."
      buttonProps={{ size: "sm", variant: "destructive" }}
    >
      حذف
    </ConfirmMutationForm>
  );
}
