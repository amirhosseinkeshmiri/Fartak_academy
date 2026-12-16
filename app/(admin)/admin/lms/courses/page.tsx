import { adminGetAllLmsCourses } from "@/data-layer/lms/courses/adminLmsCourses";
import { DeleteLmsCourseButton } from "@/features/lms/admin/courses/DeleteLmsCourseButton";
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
export const metadata: Metadata = { title: "فرتاک ادمین | توانا" };

export default async function AdminLmsCoursesPage() {
  const courses = await adminGetAllLmsCourses();

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "دوره‌ها" }, { label: "توانا" }]}
        title="توانا"
        description={`${courses.length.toLocaleString("fa-IR")} دوره برای ارائه محتوا و پیگیری یادگیری`}
        actions={
          <Button asChild>
            <Link href="/admin/lms/courses/new">افزودن دوره</Link>
          </Button>
        }
      />

      <AdminTableContainer label="توانا">
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="p-3 text-right">عنوان</th>
              <th className="p-3 text-right">آدرس صفحه</th>
              <th className="p-3 text-right">مدرس معرفی‌شده</th>
              <th className="p-3 text-right">قیمت</th>
              <th className="p-3 text-right">وضعیت</th>
              <th className="p-3 text-right">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {courses.map((course) => {
              return (
                <tr
                  key={course.id}
                  className="border-t hover:bg-muted/30 transition-colors"
                >
                  <td className="p-3 font-medium">{course.title}</td>
                  <td className="p-3 text-muted-foreground font-mono text-xs">
                    {course.slug}
                  </td>
                  <td className="p-3 text-muted-foreground">
                    {course.instructor_name ?? "—"}
                  </td>
                  <td className="p-3">{course.price.toLocaleString()} تومان</td>
                  <td className="p-3">
                    <AdminStatusBadge status={course.status} />
                  </td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-2">
                      {course.commerce_course_id ? (
                        <Button asChild size="sm">
                          <Link
                            href={`/admin/courses/${course.commerce_course_id}`}
                          >
                            فضای مدیریت دوره
                          </Link>
                        </Button>
                      ) : (
                        <AdminStatusBadge status="inactive">
                          دوره مستقل توانا
                        </AdminStatusBadge>
                      )}
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/admin/lms/courses/${course.id}/edit`}>
                          ویرایش
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/admin/lms/courses/${course.id}/chapters`}>
                          فصل‌ها
                        </Link>
                      </Button>
                      <DeleteLmsCourseButton
                        courseId={course.id}
                        courseTitle={course.title}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {courses.length === 0 && (
          <AdminEmptyState
            title="هنوز دوره‌ای در توانا ایجاد نشده است"
            description="برای افزودن فصل، درس و تکلیف، نخستین دوره توانا را ایجاد کنید."
            action={
              <Button asChild>
                <Link href="/admin/lms/courses/new">افزودن توانا</Link>
              </Button>
            }
          />
        )}
      </AdminTableContainer>
    </AdminPage>
  );
}
