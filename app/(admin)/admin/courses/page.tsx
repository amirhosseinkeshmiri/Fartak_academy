import { adminGetAllCourses } from "@/data-layer/admin/adminCourses";
import { DeleteCourseButton } from "@/features/admin/courses/DeleteCourseButton";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import type { Metadata } from "next";
import {
  AdminEmptyState,
  AdminPage,
  AdminPageHeader,
  AdminStatusBadge,
  AdminTableContainer,
} from "@/features/admin/ui/AdminPage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | دوره‌ها" };

export default async function AdminCoursesPage() {
  const courses = await adminGetAllCourses();

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "دوره‌ها" }]}
        title="دوره‌ها"
        description="مدیریت اطلاعات عمومی، قیمت و وضعیت عرضه دوره‌ها"
        actions={
          <Button asChild>
            <Link href="/admin/courses/new">افزودن دوره</Link>
          </Button>
        }
      />

      <AdminTableContainer label="دوره‌ها">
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
              <tr
                key={course.id}
                className="border-t hover:bg-muted/30 transition-colors"
              >
                <td className="p-3 font-medium">{course.title}</td>
                <td className="p-3 text-muted-foreground">{course.teacher}</td>
                <td className="p-3">{course.price.toLocaleString()} تومان</td>
                <td className="p-3">
                  <AdminStatusBadge status={course.status}>
                    {course.status === "active" ? "فعال" : course.status}
                  </AdminStatusBadge>
                </td>
                <td className="p-3">{course.actual_student_count}</td>
                <td className="p-3">{course.display_student_count}</td>
                <td className="p-3">
                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm">
                      <Link href={`/admin/courses/${course.id}`}>
                        مدیریت دوره
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link
                        href={`/courses/${course.href}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        مشاهده
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="ghost">
                      <Link href={`/admin/courses/${course.id}/edit`}>
                        ویرایش
                      </Link>
                    </Button>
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
          <AdminEmptyState
            title="هنوز دوره‌ای ایجاد نشده است"
            description="برای نمایش و فروش در سایت، نخستین دوره را ایجاد کنید."
            action={
              <Button asChild>
                <Link href="/admin/courses/new">افزودن دوره</Link>
              </Button>
            }
          />
        )}
      </AdminTableContainer>
    </AdminPage>
  );
}
