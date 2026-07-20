"use client";

import { Button } from "@/components/ui/button";
import {
  adminDeleteCourse,
  type AdminDeleteCourseResult,
} from "@/data-layer/admin/adminCourses";
import { useActionState, useEffect } from "react";
import { toast } from "react-toastify";

const INITIAL_STATE: AdminDeleteCourseResult = {
  status: "idle",
  message: "",
};

export function DeleteCourseButton({
  courseId,
  courseTitle,
}: {
  courseId: string;
  courseTitle: string;
}) {
  const [state, action, isPending] = useActionState(
    adminDeleteCourse.bind(null, courseId),
    INITIAL_STATE,
  );

  useEffect(() => {
    if (state.status === "deleted" || state.status === "archived") {
      toast.success(state.message);
    } else if (state.status === "error") {
      toast.error(state.message);
    }
  }, [state]);

  return (
    <form action={action}>
      <Button
        type="submit"
        size="sm"
        variant="destructive"
        disabled={isPending}
        onClick={(e) => {
          if (!confirm(`آیا از حذف دوره "${courseTitle}" مطمئنید؟`)) {
            e.preventDefault();
          }
        }}
      >
        {isPending ? "در حال بررسی..." : "حذف"}
      </Button>
    </form>
  );
}
