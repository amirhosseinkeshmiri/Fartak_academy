"use client";

import { Button } from "@/components/ui/button";
import { adminDeleteLmsCourse } from "@/data-layer/lms/courses/adminLmsCourses";

export function DeleteLmsCourseButton({
  courseId,
  courseTitle,
}: {
  courseId: string;
  courseTitle: string;
}) {
  return (
    <form action={adminDeleteLmsCourse.bind(null, courseId)}>
      <Button
        type="submit"
        size="sm"
        variant="destructive"
        onClick={(e) => {
          if (!confirm(`آیا از حذف دوره "${courseTitle}" مطمئنید؟\nتمام فصل‌ها و درس‌های آن نیز حذف می‌شوند.`)) {
            e.preventDefault();
          }
        }}
      >
        حذف
      </Button>
    </form>
  );
}
