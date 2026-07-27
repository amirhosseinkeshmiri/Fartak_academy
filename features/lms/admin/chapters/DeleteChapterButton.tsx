"use client";

import { adminDeleteChapter } from "@/data-layer/lms/chapters/adminLmsChapters";
import { ConfirmSubmitButton } from "@/features/admin/ui/ConfirmSubmitButton";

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
    <form action={adminDeleteChapter.bind(null, chapterId, courseId)}>
      <ConfirmSubmitButton
        size="sm"
        variant="destructive"
        confirmation={`آیا از حذف فصل "${title}" مطمئنید؟\nتمام درس‌ها و فایل‌های آن نیز حذف می‌شوند.`}
        pendingLabel="در حال حذف..."
      >
        حذف
      </ConfirmSubmitButton>
    </form>
  );
}
