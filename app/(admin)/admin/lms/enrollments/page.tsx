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

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | ثبت‌نام LMS" };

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

  async function enrollAction(formData: FormData) {
    "use server";
    const phone    = (formData.get("phone")    as string)?.trim();
    const cId      = (formData.get("courseId") as string)?.trim();
    if (!phone || !cId) return;
    await adminEnrollUser(phone, cId);
    revalidatePath("/admin/lms/enrollments");
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">ثبت‌نام LMS</h1>
        <p className="text-sm text-muted-foreground mt-1">
          ثبت‌نام دستی کاربران در دوره‌های LMS
        </p>
      </div>

      {/* Enroll form */}
      <form action={enrollAction} className="border rounded-xl p-5 flex flex-col sm:flex-row gap-3">
        <div className="flex flex-col gap-1 flex-1">
          <label className="text-xs font-medium text-muted-foreground">شماره موبایل کاربر</label>
          <input
            name="phone"
            type="text"
            placeholder="+989..."
            required
            className="border rounded-lg px-3 py-2 bg-background text-sm"
          />
        </div>
        <div className="flex flex-col gap-1 flex-1">
          <label className="text-xs font-medium text-muted-foreground">دوره</label>
          <select
            name="courseId"
            required
            defaultValue={courseId ?? ""}
            className="border rounded-lg px-3 py-2 bg-background text-sm"
          >
            <option value="">انتخاب دوره...</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
        </div>
        <div className="flex items-end">
          <Button type="submit">ثبت‌نام</Button>
        </div>
      </form>

      {/* Filter bar */}
      <div className="flex items-center gap-3">
        <CourseFilter courses={courses} currentCourseId={courseId} />
        <span className="text-sm text-muted-foreground">{enrollments.length} ثبت‌نام</span>
      </div>

      {/* Enrollment table */}
      <div className="overflow-x-auto rounded-xl border">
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
                          if (!confirm("آیا از لغو ثبت‌نام مطمئنید؟")) ev.preventDefault();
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
          <p className="text-center text-muted-foreground py-10">هیچ ثبت‌نامی یافت نشد</p>
        )}
      </div>
    </div>
  );
}
