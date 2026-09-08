import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import type { CertificateGenerationInput } from "@/features/dashboard/certificate/certificateInput";
import { isTrustedSameOriginMutation } from "@/lib/adminRequestSecurity";
import {
  hasValidCertificateImageSignature,
  MANUAL_CERTIFICATE_IMAGE_TYPES,
  MANUAL_CERTIFICATE_MAX_IMAGE_SIZE,
  normalizeCertificateDigits,
  type ManualCertificateFields,
  validateManualCertificateFields,
} from "@/lib/manualCertificateValidation";
import { requireAdmin } from "@/utils/authGuard";
import { db } from "@/utils/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ManualCourseRow = {
  id: string;
  title: string;
  title_en: string;
  duration: number;
  display_course_date: string;
  teacher: string;
};

function errorResponse(
  message: string,
  status: number,
  fieldErrors?: Record<string, string>,
) {
  return NextResponse.json(
    { success: false, message, fieldErrors },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return errorResponse("دسترسی مدیریت الزامی است.", 401);
  }

  if (!isTrustedSameOriginMutation(request)) {
    return errorResponse("مبدأ درخواست معتبر نیست.", 403);
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) return errorResponse("اطلاعات فرم قابل خواندن نیست.", 400);

  const readText = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  const fields: ManualCertificateFields = {
    firstNameFa: readText("firstNameFa"),
    lastNameFa: readText("lastNameFa"),
    firstNameEn: readText("firstNameEn"),
    lastNameEn: readText("lastNameEn"),
    nationalCode: readText("nationalCode"),
    companyName: readText("companyName"),
    courseId: readText("courseId"),
  };
  const fieldErrors = validateManualCertificateFields(fields);

  const imageValue = formData.get("instructorImage");
  const instructorImage =
    imageValue instanceof File && imageValue.size > 0 ? imageValue : null;
  let imageBytes: Uint8Array | null = null;

  if (instructorImage) {
    if (!MANUAL_CERTIFICATE_IMAGE_TYPES.has(instructorImage.type)) {
      fieldErrors.instructorImage = "فقط تصویر JPEG، PNG یا WEBP مجاز است.";
    } else if (instructorImage.size > MANUAL_CERTIFICATE_MAX_IMAGE_SIZE) {
      fieldErrors.instructorImage = "حجم تصویر نباید بیشتر از ۵ مگابایت باشد.";
    } else {
      imageBytes = new Uint8Array(await instructorImage.arrayBuffer());
      if (
        !hasValidCertificateImageSignature(imageBytes, instructorImage.type)
      ) {
        fieldErrors.instructorImage =
          "محتوای فایل با نوع تصویر آن مطابقت ندارد.";
      }
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return errorResponse("اطلاعات فرم را بررسی کنید.", 400, fieldErrors);
  }

  let course: ManualCourseRow | undefined;
  try {
    const result = await db.query<ManualCourseRow>(
      `SELECT id, title, title_en, duration::int AS duration,
              display_course_date::text AS display_course_date, teacher
         FROM courses
        WHERE id = $1
        LIMIT 1`,
      [fields.courseId],
    );
    course = result.rows[0];
  } catch (error) {
    console.error(
      "manual_certificate_course_lookup_failed",
      error instanceof Error ? error.message : "unknown",
    );
    return errorResponse("دریافت اطلاعات دوره انجام نشد.", 500);
  }

  if (!course) {
    return errorResponse("دوره انتخاب‌شده وجود ندارد.", 404, {
      courseId: "دوره انتخاب‌شده وجود ندارد.",
    });
  }

  const input: CertificateGenerationInput = {
    recipient: {
      firstNameFa: fields.firstNameFa,
      lastNameFa: fields.lastNameFa,
      firstNameEn: fields.firstNameEn,
      lastNameEn: fields.lastNameEn,
      nationalCode: normalizeCertificateDigits(fields.nationalCode),
      companyNameFa: fields.companyName,
      companyNameEn: fields.companyName,
    },
    course: {
      id: course.id,
      titleFa: course.title,
      titleEn: course.title_en,
      durationHours: course.duration,
      displayDate: course.display_course_date,
      instructorName: course.teacher,
    },
    certificateId: `manual-${randomUUID().slice(0, 8)}`,
    instructorImage:
      instructorImage && imageBytes
        ? {
            src: `data:${instructorImage.type};base64,${Buffer.from(imageBytes).toString("base64")}`,
            kind: "photo",
          }
        : undefined,
  };

  return NextResponse.json(
    { success: true, input },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
