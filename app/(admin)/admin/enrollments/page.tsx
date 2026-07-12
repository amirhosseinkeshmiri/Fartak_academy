import { getAllEnrollmentsReport } from "@/data-layer/admin/getEnrollmentReport";
import { Button } from "@/components/ui/button";
import { toShamsi } from "@/helper/toShamsi";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | گزارش ثبت‌نام‌ها" };

export default async function EnrollmentsPage() {
  const rows = await getAllEnrollmentsReport();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">گزارش ثبت‌نام‌ها</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {rows.length} ردیف ثبت‌نام
          </p>
        </div>
        <a href="/api/admin/export/enrollments" download>
          <Button size="sm">
            خروجی اکسل (همه)
          </Button>
        </a>
      </div>

      <div className="overflow-x-auto rounded-xl border">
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
          <p className="text-center text-muted-foreground py-10">
            هیچ ثبت‌نامی یافت نشد.
          </p>
        )}
      </div>
    </div>
  );
}
