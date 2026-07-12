"use client";

import { Button } from "@/components/ui/button";
import { deleteUser } from "@/data-layer/admin/deleteUser";

export function DeleteUserButton({
  userId,
  displayName,
}: {
  userId: string;
  displayName: string;
}) {
  return (
    <form action={deleteUser.bind(null, userId)}>
      <Button
        type="submit"
        size="sm"
        variant="destructive"
        onClick={(e) => {
          if (!confirm(`آیا از حذف کاربر "${displayName}" مطمئنید؟\nاین عملیات غیرقابل بازگشت است.`)) {
            e.preventDefault();
          }
        }}
      >
        حذف کاربر
      </Button>
    </form>
  );
}
