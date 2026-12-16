"use client";

import { deleteUserAction } from "@/data-layer/admin/deleteUser";
import { ConfirmMutationForm } from "@/features/admin/ui/ConfirmMutationForm";

export function DeleteUserButton({
  userId,
  displayName,
}: {
  userId: string;
  displayName: string;
}) {
  return (
    <ConfirmMutationForm
      action={deleteUserAction.bind(null, userId)}
      confirmation={`آیا از حذف کاربر "${displayName}" مطمئنید؟\nاین عملیات غیرقابل بازگشت است.`}
      pendingLabel="در حال حذف..."
      successHref="/admin/users"
      buttonProps={{ size: "sm", variant: "destructive" }}
    >
      حذف کاربر
    </ConfirmMutationForm>
  );
}
