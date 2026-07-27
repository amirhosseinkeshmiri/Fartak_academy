import { NextResponse } from "next/server";
import { requireAdmin } from "@/utils/authGuard";
import { getUserEnrollmentReport } from "@/data-layer/admin/getEnrollmentReport";
import { toShamsi } from "@/helper/toShamsi";
import * as XLSX from "xlsx";
import { isCanonicalUuid } from "@/lib/lmsCommunication";
import { neutralizeSpreadsheetCell } from "@/lib/spreadsheetSecurity";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { userId } = await params;
  if (!isCanonicalUuid(userId)) {
    return NextResponse.json({ error: "شناسه کاربر معتبر نیست." }, { status: 400 });
  }
  const report = await getUserEnrollmentReport(userId);

  if (!report) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const header = [
    "نام فارسی", "نام انگلیسی", "شماره تماس", "کد ملی",
    "سن", "جنسیت", "نام شرکت", "نام شرکت (انگلیسی)", "نوع ثبت‌نام",
    "عنوان دوره", "قیمت دوره (تومان)", "مبلغ پرداختی (تومان)", "تاریخ ثبت‌نام",
  ];

  const dataRows = report.enrollments.map((e) => [
    report.full_name,
    report.full_name_en ?? "",
    report.phone,
    report.national_code ?? "",
    report.age ?? "",
    report.gender ?? "",
    report.company_name ?? "",
    report.company_name_en ?? "",
    report.signup_model ?? "",
    e.course_title,
    e.course_price,
    e.amount_paid_tomans ?? "رایگان",
    toShamsi(e.enrolled_at),
  ].map(neutralizeSpreadsheetCell));

  const wsData = [header, ...dataRows];

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws["!cols"] = [
    { wch: 28 }, { wch: 28 }, { wch: 14 }, { wch: 14 },
    { wch: 6  }, { wch: 8  }, { wch: 24 }, { wch: 24 }, { wch: 20 },
    { wch: 36 }, { wch: 18 }, { wch: 18 }, { wch: 14 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Enrollments");

  // XLSX.write returns Uint8Array<ArrayBufferLike> which TypeScript 5.x treats as
  // incompatible with BlobPart due to strict generic variance — safe cast at runtime.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const array = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as any;
  const mimeType =
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const blob = new Blob([array as BlobPart], { type: mimeType });

  const filename = `user-enrollments-${userId.slice(0, 8)}-${new Date().toISOString().slice(0, 10)}.xlsx`;

  return new NextResponse(blob, {
    headers: {
      "Content-Type": mimeType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
