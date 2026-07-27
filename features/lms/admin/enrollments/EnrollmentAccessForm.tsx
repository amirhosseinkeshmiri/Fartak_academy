"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { AdminAlert } from "@/features/admin/ui/AdminPage";

export type EnrollmentAccessState = {
  status: "idle" | "success" | "error";
  message: string;
};

type CourseOption = {
  id: string;
  title: string;
};

type Props = {
  action: (
    previousState: EnrollmentAccessState,
    formData: FormData,
  ) => Promise<EnrollmentAccessState>;
  courses: CourseOption[];
  initialCourseId?: string;
};

const INITIAL_STATE: EnrollmentAccessState = {
  status: "idle",
  message: "",
};

export function EnrollmentAccessForm({
  action,
  courses,
  initialCourseId = "",
}: Props) {
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  const [phone, setPhone] = useState("");
  const [courseId, setCourseId] = useState(initialCourseId);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.status !== "idle" && (
        <AdminAlert tone={state.status}>
          {state.message}
        </AdminAlert>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="flex flex-1 flex-col gap-1 text-xs font-medium text-muted-foreground">
          شماره موبایل کاربر
          <input
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="برای نمونه: ۰۹۱۲۱۲۳۴۵۶۷"
            required
            className="rounded-lg border bg-background px-3 py-2 text-sm text-foreground"
          />
        </label>

        <label className="flex flex-1 flex-col gap-1 text-xs font-medium text-muted-foreground">
          دوره آموزشی
          <select
            name="courseId"
            required
            value={courseId}
            onChange={(event) => setCourseId(event.target.value)}
            className="rounded-lg border bg-background px-3 py-2 text-sm text-foreground"
          >
            <option value="">انتخاب دوره...</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-end">
          <Button
            type="submit"
            disabled={pending || !phone.trim() || !courseId}
          >
            {pending ? "در حال ثبت..." : "افزودن دسترسی"}
          </Button>
        </div>
      </div>
    </form>
  );
}
