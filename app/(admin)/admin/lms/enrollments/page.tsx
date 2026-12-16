import {
  adminGetLmsEnrollments,
  adminEnrollUser,
  adminUnenrollUserAction,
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
  AdminFilterBar,
  AdminPage,
  AdminPageHeader,
  AdminTableContainer,
} from "@/features/admin/ui/AdminPage";
import { ConfirmMutationForm } from "@/features/admin/ui/ConfirmMutationForm";
import { AdminPagination } from "@/features/admin/ui/AdminPagination";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | دسترسی آموزشی" };

export default async function AdminLmsEnrollmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string; page?: string }>;
}) {
  const { courseId, page } = await searchParams;
  const [enrollmentResult, courses] = await Promise.all([
    adminGetLmsEnrollments(courseId, page),
    adminGetAllLmsCourses(),
  ]);
  const enrollments = enrollmentResult.items;
  const isMissingPage =
    enrollmentResult.total > 0 &&
    enrollmentResult.page > enrollmentResult.totalPages;

  async function enrollAction(
    previousState: EnrollmentAccessState,
    formData: FormData,
  ): Promise<EnrollmentAccessState> {
    "use server";
    void previousState;
    const phone = (formData.get("phone") as string)?.trim();
    const cId = (formData.get("courseId") as string)?.trim();
    if (!phone || !cId) {
      return {
        status: "error",
        message: "شماره موبایل و توانا را انتخاب کنید.",
      };
    }
    const result = await adminEnrollUser(phone, cId);
    if (!result.success) {
      return {
        status: "error",
        message: result.message,
      };
    }
    revalidatePath("/admin/lms/enrollments");
    return {
      status: "success",
      message: result.message,
    };
  }

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "ثبت‌نام‌ها" }, { label: "دسترسی آموزشی" }]}
        title="دسترسی آموزشی"
        description="افزودن دانشجو به توانا و مدیریت دسترسی‌های فعلی"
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
      <AdminFilterBar
        summary={`${enrollmentResult.total.toLocaleString("fa-IR")} دسترسی`}
      >
        <CourseFilter courses={courses} currentCourseId={courseId} />
        {courseId && (
          <Button asChild size="sm" variant="ghost">
            <Link href="/admin/lms/enrollments">پاک‌کردن فیلتر</Link>
          </Button>
        )}
      </AdminFilterBar>

      {/* Enrollment table */}
      <AdminTableContainer label="دسترسی‌های آموزشی">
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
              <tr
                key={e.id}
                className="border-t hover:bg-muted/30 transition-colors"
              >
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
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/lms/profile/${e.user_id}`}>پروفایل</Link>
                    </Button>
                    <ConfirmMutationForm
                      action={adminUnenrollUserAction.bind(null, e.id)}
                      confirmation={`دسترسی آموزشی این دانشجو به دوره «${e.course_title}» لغو شود؟ دانشجو دیگر به محتوای دوره دسترسی نخواهد داشت.`}
                      pendingLabel="در حال لغو..."
                      buttonProps={{
                        size: "sm",
                        variant: "destructive",
                      }}
                    >
                      لغو ثبت‌نام
                    </ConfirmMutationForm>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {enrollments.length === 0 && (
          <AdminEmptyState
            title={
              isMissingPage
                ? "این صفحه از دسترسی‌های آموزشی وجود ندارد"
                : "دسترسی آموزشی در این فهرست وجود ندارد"
            }
            description={
              isMissingPage
                ? "با دکمه قبلی به آخرین صفحه موجود برگردید."
                : courseId
                  ? "برای این دوره هنوز دانشجویی ثبت نشده است. می‌توانید از فرم بالا دسترسی اضافه کنید یا فیلتر را پاک کنید."
                  : "با فرم بالا شماره موبایل و دوره را انتخاب کنید تا نخستین دسترسی آموزشی ثبت شود."
            }
          />
        )}
      </AdminTableContainer>
      <AdminPagination
        page={enrollmentResult.page}
        totalPages={enrollmentResult.totalPages}
        pathname="/admin/lms/enrollments"
        query={{ courseId }}
      />
    </AdminPage>
  );
}
