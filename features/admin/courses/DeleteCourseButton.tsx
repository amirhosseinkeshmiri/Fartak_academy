"use client";

import { Button } from "@/components/ui/button";
import { adminDeleteCourse } from "@/data-layer/admin/adminCourses";

export function DeleteCourseButton({
  courseId,
  courseTitle,
}: {
  courseId: string;
  courseTitle: string;
}) {
  return (
    <form action={adminDeleteCourse.bind(null, courseId)}>
      <Button
        type="submit"
        size="sm"
        variant="destructive"
        onClick={(e) => {
          if (!confirm(`آیا از حذف دوره "${courseTitle}" مطمئنید؟`)) {
            e.preventDefault();
          }
        }}
      >
        حذف
      </Button>
    </form>
  );
}
