import type { Metadata } from "next";
import { adminGetAllCourses } from "@/data-layer/admin/adminCourses";
import { ManualCertificateForm } from "@/features/admin/certificates/ManualCertificateForm";
import { AdminPage, AdminPageHeader } from "@/features/admin/ui/AdminPage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "فرتاک ادمین | صدور دستی گواهینامه",
};

export default async function ManualCertificatePage() {
  const courses = await adminGetAllCourses();

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "گواهینامه‌ها" }, { label: "صدور دستی" }]}
        title="ساخت گواهینامه"
        description="صدور گواهینامه بدون ایجاد حساب کاربری یا ذخیره اطلاعات دریافت‌کننده"
      />
      <ManualCertificateForm
        courses={courses.map(({ id, title, teacher }) => ({
          id,
          title,
          teacher,
        }))}
      />
    </AdminPage>
  );
}
