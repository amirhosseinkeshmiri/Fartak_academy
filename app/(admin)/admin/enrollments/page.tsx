import { getEnrollmentsReportPage } from "@/data-layer/admin/getEnrollmentReport";
import { Button } from "@/components/ui/button";
import { toShamsi } from "@/helper/toShamsi";
import type { Metadata } from "next";
import {
  AdminEmptyState,
  AdminPage,
  AdminPageHeader,
  AdminTableContainer,
} from "@/features/admin/ui/AdminPage";
import { AdminPagination } from "@/features/admin/ui/AdminPagination";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | گزارش ثبت‌نام‌ها" };

export default async function EnrollmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page } = await searchParams;
  const result = await getEnrollmentsReportPage(page);
  const rows = result.items;
  const isMissingPage = result.total > 0 && result.page > result.totalPages;

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "ثبت‌نام‌ها" }, { label: "خریدها" }]}
        title="خریدهای دوره"
        description={`${result.total.toLocaleString("fa-IR")} ثبت‌نام حاصل از خرید یا ثبت‌نام دستی دوره‌ها`}
        actions={
          <a href="/api/admin/export/enrollments" download>
            <Button size="sm">خروجی اکسل (همه)</Button>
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
              <tr
                key={i}
                className="border-t hover:bg-muted/30 transition-colors"
              >
                <td className="p-3">{row.full_name}</td>
                <td className="p-3 font-mono">{row.phone}</td>
                <td className="p-3">{row.course_title}</td>
                <td className="p-3">{toShamsi(row.enrolled_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <AdminEmptyState
            title={
              isMissingPage
                ? "این صفحه از خریدها وجود ندارد"
                : "هیچ خریدی یافت نشد"
            }
            description={
              isMissingPage
                ? "با دکمه قبلی به آخرین صفحه موجود برگردید."
                : undefined
            }
          />
        )}
      </AdminTableContainer>
      <AdminPagination
        page={result.page}
        totalPages={result.totalPages}
        pathname="/admin/enrollments"
      />
    </AdminPage>
  );
}
