import { adminGetAllLmsCourses } from "@/data-layer/lms/courses/adminLmsCourses";
import { DeleteLmsCourseButton } from "@/features/lms/admin/courses/DeleteLmsCourseButton";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | دوره‌های LMS" };

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  published: { label: "منتشر شده",  className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" },
  draft:     { label: "پیش‌نویس",   className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400" },
  archived:  { label: "آرشیو",       className: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400" },
};

export default async function AdminLmsCoursesPage() {
  const courses = await adminGetAllLmsCourses();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">مدیریت دوره‌های LMS</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {courses.length} دوره
          </p>
        </div>
        <Link href="/admin/lms/courses/new">
          <Button>+ افزودن دوره</Button>
        </Link>
      </div>

      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="p-3 text-right">عنوان</th>
              <th className="p-3 text-right">Slug</th>
              <th className="p-3 text-right">مدرس</th>
              <th className="p-3 text-right">قیمت</th>
              <th className="p-3 text-right">وضعیت</th>
              <th className="p-3 text-right">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {courses.map((course) => {
              const s = STATUS_LABELS[course.status] ?? STATUS_LABELS.draft;
              return (
                <tr key={course.id} className="border-t hover:bg-muted/30 transition-colors">
                  <td className="p-3 font-medium">{course.title}</td>
                  <td className="p-3 text-muted-foreground font-mono text-xs">{course.slug}</td>
                  <td className="p-3 text-muted-foreground">{course.instructor_name ?? "—"}</td>
                  <td className="p-3">{course.price.toLocaleString()} تومان</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${s.className}`}>
                      {s.label}
                    </span>
                  </td>
                  <td className="p-3">
                    <div className="flex gap-2">
                      <Link href={`/admin/lms/courses/${course.id}/edit`}>
                        <Button size="sm" variant="outline">ویرایش</Button>
                      </Link>
                      <Link href={`/admin/lms/courses/${course.id}/chapters`}>
                        <Button size="sm" variant="outline">فصل‌ها</Button>
                      </Link>
                      <DeleteLmsCourseButton courseId={course.id} courseTitle={course.title} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {courses.length === 0 && (
          <p className="text-center text-muted-foreground py-10">هیچ دوره‌ای یافت نشد</p>
        )}
      </div>
    </div>
  );
}
