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
        variant="outline"
        className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={(e) => {
          if (!confirm(`دوره آموزشی «${courseTitle}» برای همیشه حذف شود؟\nتمام فصل‌ها، درس‌ها، فایل‌ها، تکالیف و پاسخ‌های دانشجویان آن نیز حذف می‌شوند و این عملیات برگشت‌پذیر نیست.`)) {
            e.preventDefault();
          }
        }}
      >
        حذف
      </Button>
    </form>
  );
}
