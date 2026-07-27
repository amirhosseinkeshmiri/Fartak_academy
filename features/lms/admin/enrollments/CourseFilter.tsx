"use client";

type Course = { id: string; title: string };

type Props = {
  courses: Course[];
  currentCourseId?: string;
};

export function CourseFilter({ courses, currentCourseId }: Props) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground sm:flex-row sm:items-center">
      دوره آموزشی
      <select
        aria-label="فیلتر بر اساس دوره آموزشی"
        value={currentCourseId ?? ""}
        onChange={(e) => {
          const url = e.target.value
            ? `?courseId=${e.target.value}`
            : "";
          window.location.href = `/admin/lms/enrollments${url}`;
        }}
        className="h-10 max-w-full rounded-md border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="">همه دوره‌ها</option>
        {courses.map((c) => (
          <option key={c.id} value={c.id}>{c.title}</option>
        ))}
      </select>
    </label>
  );
}
