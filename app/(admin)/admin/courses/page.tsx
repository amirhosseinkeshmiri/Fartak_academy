import { adminGetAllCourses } from "@/data-layer/admin/adminCourses";
import { DeleteCourseButton } from "@/features/admin/courses/DeleteCourseButton";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | دوره‌ها" };

export default async function AdminCoursesPage() {
  const courses = await adminGetAllCourses();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">مدیریت دوره‌ها</h1>
        <Link href="/admin/courses/new">
          <Button>+ افزودن دوره</Button>
        </Link>
      </div>

      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="p-3 text-right">عنوان</th>
              <th className="p-3 text-right">مدرس</th>
              <th className="p-3 text-right">قیمت</th>
              <th className="p-3 text-right">وضعیت</th>
              <th className="p-3 text-right">دانشجوی واقعی</th>
              <th className="p-3 text-right">تعداد عمومی</th>
              <th className="p-3 text-right">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {courses.map((course) => (
              <tr key={course.id} className="border-t hover:bg-muted/30 transition-colors">
                <td className="p-3 font-medium">{course.title}</td>
                <td className="p-3 text-muted-foreground">{course.teacher}</td>
                <td className="p-3">{course.price.toLocaleString()} تومان</td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    course.status === "active"
                      ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                      : "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
                  }`}>
                    {course.status === "active" ? "فعال" : course.status}
                  </span>
                </td>
                <td className="p-3">{course.actual_student_count}</td>
                <td className="p-3">{course.display_student_count}</td>
                <td className="p-3">
                  <div className="flex gap-2">
                    <Link href={`/courses/${course.href}`} target="_blank">
                      <Button size="sm" variant="outline">مشاهده</Button>
                    </Link>
                    <Link href={`/admin/courses/${course.id}/edit`}>
                      <Button size="sm" variant="outline">ویرایش</Button>
                    </Link>
                    <DeleteCourseButton
                      courseId={course.id}
                      courseTitle={course.title}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {courses.length === 0 && (
          <p className="text-center text-muted-foreground py-10">هیچ دوره‌ای یافت نشد</p>
        )}
      </div>
    </div>
  );
}
