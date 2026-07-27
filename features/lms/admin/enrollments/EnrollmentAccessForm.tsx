"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { AdminAlert, AdminField } from "@/features/admin/ui/AdminPage";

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
        <AdminField
          label="شماره موبایل کاربر"
          htmlFor="enrollment-phone"
          required
          description="شماره ثبت‌شده در حساب کاربر را وارد کنید."
          className="flex-1"
        >
          <input
            id="enrollment-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            aria-describedby="enrollment-phone-description"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="برای نمونه: ۰۹۱۲۱۲۳۴۵۶۷"
            required
            className="h-10 rounded-md border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </AdminField>

        <AdminField
          label="دوره آموزشی"
          htmlFor="enrollment-course"
          required
          className="flex-1"
        >
          <select
            id="enrollment-course"
            name="courseId"
            required
            value={courseId}
            onChange={(event) => setCourseId(event.target.value)}
            className="h-10 rounded-md border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">انتخاب دوره...</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </AdminField>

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
