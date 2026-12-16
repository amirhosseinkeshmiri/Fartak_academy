"use client";

import { adminDeleteChapterAction } from "@/data-layer/lms/chapters/adminLmsChapters";
import { ConfirmMutationForm } from "@/features/admin/ui/ConfirmMutationForm";

export function DeleteChapterButton({
  chapterId,
  courseId,
  title,
}: {
  chapterId: string;
  courseId: string;
  title: string;
}) {
  return (
    <ConfirmMutationForm
      action={adminDeleteChapterAction.bind(null, chapterId, courseId)}
      confirmation={`آیا از حذف فصل "${title}" مطمئنید؟\nتمام درس‌ها و فایل‌های آن نیز حذف می‌شوند.`}
      pendingLabel="در حال حذف..."
      buttonProps={{ size: "sm", variant: "destructive" }}
    >
      حذف
    </ConfirmMutationForm>
  );
}
