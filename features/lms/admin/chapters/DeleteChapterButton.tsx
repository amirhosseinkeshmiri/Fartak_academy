"use client";

import { Button } from "@/components/ui/button";
import { adminDeleteChapter } from "@/data-layer/lms/chapters/adminLmsChapters";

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
      <Button
        type="submit"
        size="sm"
        variant="destructive"
        onClick={(e) => {
          if (!confirm(`آیا از حذف فصل "${title}" مطمئنید؟\nتمام درس‌ها و فایل‌های آن نیز حذف می‌شوند.`)) {
            e.preventDefault();
          }
        }}
      >
        حذف
      </Button>
    </form>
  );
}
