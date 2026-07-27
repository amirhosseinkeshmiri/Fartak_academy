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
export const metadata: Metadata = { title: "فرتاک ادمین | دوره‌های آموزشی" };

const STATUS_LABELS: Record<string, string> = {
  published: "منتشر شده",
  draft: "پیش‌نویس",
  archived: "آرشیو",
};

export default async function AdminLmsCoursesPage() {
  const courses = await adminGetAllLmsCourses();

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "دوره‌ها" }, { label: "دوره‌های آموزشی" }]}
        title="دوره‌های آموزشی"
        description={`${courses.length.toLocaleString("fa-IR")} دوره برای ارائه محتوا و پیگیری یادگیری`}
        actions={
        <Link href="/admin/lms/courses/new">
          <Button>+ افزودن دوره</Button>
        </Link>
        }
      />

      <AdminTableContainer>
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
              const statusLabel = STATUS_LABELS[course.status] ?? STATUS_LABELS.draft;
              return (
                <tr key={course.id} className="border-t hover:bg-muted/30 transition-colors">
                  <td className="p-3 font-medium">{course.title}</td>
                  <td className="p-3 text-muted-foreground font-mono text-xs">{course.slug}</td>
                  <td className="p-3 text-muted-foreground">{course.instructor_name ?? "—"}</td>
                  <td className="p-3">{course.price.toLocaleString()} تومان</td>
                  <td className="p-3">
                    <AdminStatusBadge status={course.status}>
                      {statusLabel}
                    </AdminStatusBadge>
                  </td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-2">
                      {course.commerce_course_id ? (
                        <Link href={`/admin/courses/${course.commerce_course_id}`}>
                          <Button size="sm">فضای مدیریت دوره</Button>
                        </Link>
                      ) : (
                        <AdminStatusBadge status="inactive">
                          دوره آموزشی مستقل
                        </AdminStatusBadge>
                      )}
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
          <AdminEmptyState
            title="هنوز دوره آموزشی ایجاد نشده است"
            description="برای افزودن فصل، درس و تکلیف، نخستین دوره آموزشی را ایجاد کنید."
            action={
              <Link href="/admin/lms/courses/new">
                <Button>افزودن دوره آموزشی</Button>
              </Link>
            }
          />
        )}
      </AdminTableContainer>
    </AdminPage>
  );
}
