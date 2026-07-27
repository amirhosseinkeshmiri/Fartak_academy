import { getAllEnrollmentsReport } from "@/data-layer/admin/getEnrollmentReport";
import { Button } from "@/components/ui/button";
import { toShamsi } from "@/helper/toShamsi";
import type { Metadata } from "next";
import {
  AdminEmptyState,
  AdminPage,
  AdminPageHeader,
  AdminTableContainer,
} from "@/features/admin/ui/AdminPage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | گزارش ثبت‌نام‌ها" };

export default async function EnrollmentsPage() {
  const rows = await getAllEnrollmentsReport();

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "ثبت‌نام‌ها" }, { label: "خریدها" }]}
        title="خریدهای دوره"
        description={`${rows.length.toLocaleString("fa-IR")} ثبت‌نام حاصل از خرید یا ثبت‌نام دستی دوره‌های فروش`}
        actions={
        <a href="/api/admin/export/enrollments" download>
          <Button size="sm">
            خروجی اکسل (همه)
          </Button>
        </a>
        }
      />

      <AdminTableContainer>
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="p-3 text-right">نام کامل</th>
              <th className="p-3 text-right">شماره تماس</th>
              <th className="p-3 text-right">عنوان دوره</th>
              <th className="p-3 text-right">تاریخ ثبت‌نام</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-t hover:bg-muted/30 transition-colors">
                <td className="p-3">{row.full_name}</td>
                <td className="p-3 font-mono">{row.phone}</td>
                <td className="p-3">{row.course_title}</td>
                <td className="p-3">{toShamsi(row.enrolled_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <AdminEmptyState title="هیچ خریدی یافت نشد" />
        )}
      </AdminTableContainer>
    </AdminPage>
  );
}
