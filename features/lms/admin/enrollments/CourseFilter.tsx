"use client";

type Course = { id: string; title: string };

type Props = {
  courses: Course[];
  currentCourseId?: string;
};

export function CourseFilter({ courses, currentCourseId }: Props) {
  return (
    <select
      value={currentCourseId ?? ""}
      onChange={(e) => {
        const url = e.target.value
          ? `?courseId=${e.target.value}`
          : "?";
        window.location.href = `/admin/lms/enrollments${url}`;
      }}
      className="border rounded-lg px-3 py-2 bg-background text-sm"
    >
      <option value="">همه دوره‌ها</option>
      {courses.map((c) => (
        <option key={c.id} value={c.id}>{c.title}</option>
      ))}
    </select>
  );
}
