"use client";

import { adminDeleteLmsCourse } from "@/data-layer/lms/courses/adminLmsCourses";
import { ConfirmSubmitButton } from "@/features/admin/ui/ConfirmSubmitButton";

export function DeleteLmsCourseButton({
  courseId,
  courseTitle,
}: {
  courseId: string;
  courseTitle: string;
}) {
  return (
    <form action={adminDeleteLmsCourse.bind(null, courseId)}>
      <ConfirmSubmitButton
        size="sm"
        variant="outline"
        className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
        confirmation={`دوره آموزشی «${courseTitle}» برای همیشه حذف شود؟\nتمام فصل‌ها، درس‌ها، فایل‌ها، تکالیف و پاسخ‌های دانشجویان آن نیز حذف می‌شوند و این عملیات برگشت‌پذیر نیست.`}
        pendingLabel="در حال حذف..."
      >
        حذف
      </ConfirmSubmitButton>
    </form>
  );
}
