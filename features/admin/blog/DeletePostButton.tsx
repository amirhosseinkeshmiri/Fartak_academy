"use client";

import { Button } from "@/components/ui/button";
import { adminDeletePost } from "@/data-layer/admin/adminBlog";

export function DeletePostButton({
  postId,
  postTitle,
}: {
  postId: string;
  postTitle: string;
}) {
  return (
    <form action={adminDeletePost.bind(null, postId)}>
      <Button
        type="submit"
        size="sm"
        variant="destructive"
        onClick={(e) => {
          if (!confirm(`آیا از حذف مقاله "${postTitle}" مطمئنید؟`)) {
            e.preventDefault();
          }
        }}
      >
        حذف
      </Button>
    </form>
  );
}
