import { getUserEnrollmentReport } from "@/data-layer/admin/getEnrollmentReport";
import { DeleteUserButton } from "@/features/admin/users/DeleteUserButton";
import { Button } from "@/components/ui/button";
import { notFound } from "next/navigation";
import { toShamsi } from "@/helper/toShamsi";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | جزئیات کاربر" };

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;
  const report = await getUserEnrollmentReport(userId);

  if (!report) notFound();

  const displayName =
    report.full_name && report.full_name !== report.phone
      ? report.full_name
      : "—";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">جزئیات کاربر</h1>
        <div className="flex gap-2">
          <a href={`/api/admin/export/user/${userId}`} download>
            <Button size="sm" variant="outline">
              خروجی اکسل
            </Button>
          </a>
          <DeleteUserButton
            userId={userId}
            displayName={displayName !== "—" ? displayName : report.phone}
          />
        </div>
      </div>

      {/* User Info Card */}
      <div className="border rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div>
          <span className="text-muted-foreground">نام کامل:</span>{" "}
          <span className="font-medium">{displayName}</span>
        </div>
        <div>
          <span className="text-muted-foreground">شماره تماس:</span>{" "}
          <span className="font-mono font-medium">{report.phone}</span>
        </div>
        <div>
          <span className="text-muted-foreground">تاریخ ثبت‌نام:</span>{" "}
          <span className="font-medium">
            {report.registered_at ? toShamsi(report.registered_at) : "—"}
          </span>
        </div>
        <div>
          <span className="text-muted-foreground">تعداد دوره‌های ثبت‌نام شده:</span>{" "}
          <span className="font-bold text-primary">{report.total_enrolled}</span>
        </div>
      </div>

      {/* Enrollments Table */}
      <div>
        <h2 className="text-lg font-semibold mb-3">دوره‌های ثبت‌نام شده</h2>
        {report.enrollments.length === 0 ? (
          <p className="text-muted-foreground text-sm">هیچ دوره‌ای ثبت‌نام نشده است.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="p-3 text-right">عنوان دوره</th>
                  <th className="p-3 text-right">تاریخ ثبت‌نام</th>
                </tr>
              </thead>
              <tbody>
                {report.enrollments.map((e, i) => (
                  <tr key={i} className="border-t hover:bg-muted/30 transition-colors">
                    <td className="p-3 font-medium">{e.course_title}</td>
                    <td className="p-3">{toShamsi(e.enrolled_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
