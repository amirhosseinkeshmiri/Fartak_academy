"use client";

import { adminDeleteLmsCourseAction } from "@/data-layer/lms/courses/adminLmsCourses";
import { ConfirmMutationForm } from "@/features/admin/ui/ConfirmMutationForm";

export function DeleteLmsCourseButton({
  courseId,
  courseTitle,
}: {
  courseId: string;
  courseTitle: string;
}) {
  return (
    <ConfirmMutationForm
      action={adminDeleteLmsCourseAction.bind(null, courseId)}
      confirmation={`دوره آموزشی «${courseTitle}» برای همیشه حذف شود؟\nتمام فصل‌ها، درس‌ها، فایل‌ها، تکالیف و پاسخ‌های دانشجویان آن نیز حذف می‌شوند و این عملیات برگشت‌پذیر نیست.`}
      pendingLabel="در حال حذف..."
      buttonProps={{
        size: "sm",
        variant: "outline",
        className:
          "border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive",
      }}
    >
      حذف
    </ConfirmMutationForm>
  );
}
