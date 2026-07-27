import { NextResponse } from "next/server";
import { requireAdmin } from "@/utils/authGuard";
import { getAllEnrollmentsReport } from "@/data-layer/admin/getEnrollmentReport";
import { toShamsi } from "@/helper/toShamsi";
import * as XLSX from "xlsx";
import { neutralizeSpreadsheetCell } from "@/lib/spreadsheetSecurity";

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rows = await getAllEnrollmentsReport();

  const header = [
    "نام فارسی", "نام انگلیسی", "شماره تماس", "کد ملی",
    "سن", "جنسیت", "نام شرکت", "نام شرکت (انگلیسی)", "نوع ثبت‌نام",
    "عنوان دوره", "قیمت دوره (تومان)", "مبلغ پرداختی (تومان)", "تاریخ ثبت‌نام",
  ];

  const dataRows = rows.map((r) => [
    r.full_name,
    r.full_name_en ?? "",
    r.phone,
    r.national_code ?? "",
    r.age ?? "",
    r.gender ?? "",
    r.company_name ?? "",
    r.company_name_en ?? "",
    r.signup_model ?? "",
    r.course_title,
    r.course_price,
    r.amount_paid_tomans ?? "رایگان",
    toShamsi(r.enrolled_at),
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

  const filename = `all-enrollments-${new Date().toISOString().slice(0, 10)}.xlsx`;

  return new NextResponse(blob, {
    headers: {
      "Content-Type": mimeType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
