import {
  adminGetLmsEnrollments,
  adminEnrollUser,
  adminUnenrollUser,
} from "@/data-layer/lms/admin/adminLmsEnrollments";
import { adminGetAllLmsCourses } from "@/data-layer/lms/courses/adminLmsCourses";
import { CourseFilter } from "@/features/lms/admin/enrollments/CourseFilter";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import type { Metadata } from "next";
import {
  EnrollmentAccessForm,
  type EnrollmentAccessState,
} from "@/features/lms/admin/enrollments/EnrollmentAccessForm";
import {
  AdminCard,
  AdminEmptyState,
  AdminPage,
  AdminPageHeader,
  AdminTableContainer,
} from "@/features/admin/ui/AdminPage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | دسترسی آموزشی" };

export default async function AdminLmsEnrollmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string }>;
}) {
  const { courseId } = await searchParams;
  const [enrollments, courses] = await Promise.all([
    adminGetLmsEnrollments(courseId),
    adminGetAllLmsCourses(),
  ]);

  async function enrollAction(
    previousState: EnrollmentAccessState,
    formData: FormData,
  ): Promise<EnrollmentAccessState> {
    "use server";
    void previousState;
    const phone    = (formData.get("phone")    as string)?.trim();
    const cId      = (formData.get("courseId") as string)?.trim();
    if (!phone || !cId) {
      return {
        status: "error",
        message: "شماره موبایل و دوره آموزشی را انتخاب کنید.",
      };
    }
    const result = await adminEnrollUser(phone, cId);
    if (result.error) {
      return {
        status: "error",
        message:
          result.error === "کاربری با این شماره یافت نشد"
            ? result.error
            : "افزودن دسترسی انجام نشد. لطفاً دوباره تلاش کنید.",
      };
    }
    revalidatePath("/admin/lms/enrollments");
    return {
      status: "success",
      message: "دسترسی آموزشی کاربر با موفقیت ثبت شد.",
    };
  }

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "ثبت‌نام‌ها" }, { label: "دسترسی آموزشی" }]}
        title="دسترسی آموزشی"
        description="افزودن دانشجو به دوره آموزشی و مدیریت دسترسی‌های فعلی"
      />

      {/* Enroll form */}
      <AdminCard>
        <EnrollmentAccessForm
          action={enrollAction}
          courses={courses}
          initialCourseId={courseId}
        />
      </AdminCard>

      {/* Filter bar */}
      <div className="flex items-center gap-3">
        <CourseFilter courses={courses} currentCourseId={courseId} />
        <span className="text-sm text-muted-foreground">{enrollments.length} ثبت‌نام</span>
      </div>

      {/* Enrollment table */}
      <AdminTableContainer>
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="p-3 text-right">کاربر</th>
              <th className="p-3 text-right">شماره</th>
              <th className="p-3 text-right">دوره</th>
              <th className="p-3 text-right">تاریخ ثبت‌نام</th>
              <th className="p-3 text-right">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {enrollments.map((e) => (
              <tr key={e.id} className="border-t hover:bg-muted/30 transition-colors">
                <td className="p-3 font-medium">
                  {e.first_name || e.last_name
                    ? `${e.first_name ?? ""} ${e.last_name ?? ""}`.trim()
                    : "—"}
                </td>
                <td className="p-3 text-muted-foreground">{e.phone}</td>
                <td className="p-3">{e.course_title}</td>
                <td className="p-3 text-muted-foreground text-xs">
                  {new Date(e.enrolled_at).toLocaleDateString("fa-IR")}
                </td>
                <td className="p-3">
                  <div className="flex gap-2">
                    <Link href={`/lms/profile/${e.user_id}`}>
                      <Button type="button" size="sm" variant="outline">پروفایل</Button>
                    </Link>
                    <form action={adminUnenrollUser.bind(null, e.id)}>
                      <Button
                        type="submit"
                        size="sm"
                        variant="destructive"
                        onClick={(ev) => {
                          if (!confirm("دسترسی آموزشی این دانشجو لغو شود؟ دانشجو دیگر به محتوای دوره دسترسی نخواهد داشت.")) ev.preventDefault();
                        }}
                      >
                        لغو ثبت‌نام
                      </Button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {enrollments.length === 0 && (
          <AdminEmptyState title="هیچ دسترسی آموزشی یافت نشد" />
        )}
      </AdminTableContainer>
    </AdminPage>
  );
}
