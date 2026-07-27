"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  AdminActions,
  AdminAlert,
  AdminField,
} from "@/features/admin/ui/AdminPage";
import { Button } from "@/components/ui/button";

export type MentorUserOption = {
  id: string;
  phone: string;
  role: string;
  first_name: string | null;
  last_name: string | null;
};

export type MentorStudentOption = {
  user_id: string;
  course_id: string;
  phone: string;
  first_name: string | null;
  last_name: string | null;
  course_title: string;
};

export type MentorCourseOption = {
  id: string;
  title: string;
};

export type MentorAssignmentState = {
  status: "idle" | "success" | "error";
  message: string;
};

type Props = {
  action: (
    previousState: MentorAssignmentState,
    formData: FormData,
  ) => Promise<MentorAssignmentState>;
  users: MentorUserOption[];
  students: MentorStudentOption[];
  courses: MentorCourseOption[];
};

function displayName(
  first: string | null,
  last: string | null,
  phone: string,
): string {
  return first || last ? `${first ?? ""} ${last ?? ""}`.trim() : phone;
}

export function MentorAssignmentForm({
  action,
  users,
  students,
  courses,
}: Props) {
  const [state, formAction, pending] = useActionState(action, {
    status: "idle",
    message: "",
  } satisfies MentorAssignmentState);
  const [mentorId, setMentorId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [studentId, setStudentId] = useState("");
  const eligibleStudents = students.filter(
    (student) => student.course_id === courseId,
  );
  const hasSelectedCourse = courseId.length > 0;
  const hasEligibleStudents = eligibleStudents.length > 0;

  return (
    <form action={formAction} className="rounded-xl border bg-background p-5">
      <div className="mb-4">
        <h2 className="text-lg font-semibold">تخصیص یا تغییر منتور</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          کاربر انتخاب شده در صورت نیاز به نقش منتور ارتقا داده می شود. دانشجو
          باید قبلا در دوره توانا ثبت نام شده باشد.
        </p>
      </div>

      {state.status !== "idle" && (
        <AdminAlert tone={state.status} className="mb-4">
          {state.message}
        </AdminAlert>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <AdminField label="منتور" htmlFor="mentor-assignment-mentor" required>
          <select
            id="mentor-assignment-mentor"
            name="mentorId"
            required
            value={mentorId}
            onChange={(event) => setMentorId(event.target.value)}
            className="h-10 rounded-md border bg-background px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">انتخاب منتور</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {displayName(user.first_name, user.last_name, user.phone)} -{" "}
                {user.role === "mentor" ? "منتور" : "کاربر"}
              </option>
            ))}
          </select>
        </AdminField>

        <AdminField label="دوره توانا" htmlFor="mentor-assignment-course" required>
          <select
            id="mentor-assignment-course"
            name="courseId"
            required
            value={courseId}
            onChange={(event) => {
              setCourseId(event.target.value);
              setStudentId("");
            }}
            className="h-10 rounded-md border bg-background px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">انتخاب دوره</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </AdminField>

        <AdminField
          label="دانشجوی توانا"
          htmlFor="mentor-assignment-student"
          required
          description="فقط دانشجویان دارای دسترسی آموزشی این دوره نمایش داده می‌شوند."
        >
          <select
            id="mentor-assignment-student"
            name="studentId"
            aria-describedby="mentor-assignment-student-description"
            required
            disabled={!hasSelectedCourse || !hasEligibleStudents}
            value={studentId}
            onChange={(event) => setStudentId(event.target.value)}
            className="h-10 rounded-md border bg-background px-3 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">
              {!hasSelectedCourse
                ? "ابتدا دوره را انتخاب کنید"
                : hasEligibleStudents
                  ? "انتخاب دانشجو"
                  : "دانشجوی ثبت‌نام‌شده‌ای وجود ندارد"}
            </option>
            {eligibleStudents.map((student) => (
              <option
                key={`${student.user_id}-${student.course_id}`}
                value={student.user_id}
              >
                {displayName(
                  student.first_name,
                  student.last_name,
                  student.phone,
                )}
              </option>
            ))}
          </select>
        </AdminField>
      </div>

      {hasSelectedCourse && !hasEligibleStudents && (
        <p className="mt-4 text-sm text-amber-700 dark:text-amber-400">
          برای این دوره دانشجویی با دسترسی آموزشی وجود ندارد. ابتدا دانشجو را در{" "}
          <Link
            href={`/admin/lms/enrollments?courseId=${encodeURIComponent(courseId)}`}
            className="font-semibold underline underline-offset-4"
          >
            بخش دسترسی آموزشی
          </Link>{" "}
          ثبت‌نام کنید.
        </p>
      )}

      <AdminActions className="mt-5">
        <Button
          type="submit"
          disabled={pending || !mentorId || !courseId || !studentId}
          className="min-w-28"
        >
          {pending ? "در حال ثبت..." : "ثبت تخصیص"}
        </Button>
      </AdminActions>
    </form>
  );
}
