"use client";

import { useEffect, useState } from "react";
import { ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AdminAlert,
  AdminCard,
  AdminField,
  AdminSection,
} from "@/features/admin/ui/AdminPage";
import Certificate from "@/features/dashboard/certificate/Certificate";
import type { CertificateGenerationInput } from "@/features/dashboard/certificate/certificateInput";

type CourseOption = {
  id: string;
  title: string;
  teacher: string;
};

type GenerationResponse =
  | { success: true; input: CertificateGenerationInput }
  | {
      success: false;
      message: string;
      fieldErrors?: Record<string, string>;
    };

const inputClassName =
  "min-h-10 rounded-lg border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function ManualCertificateForm({
  courses,
}: {
  courses: CourseOption[];
}) {
  const [result, setResult] = useState<CertificateGenerationInput | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleImageChange(event: React.ChangeEvent<HTMLInputElement>) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const file = event.target.files?.[0];
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
    setErrors((current) => ({ ...current, instructorImage: "" }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    setPending(true);
    setMessage("");
    setErrors({});
    setResult(null);

    try {
      const response = await fetch("/api/admin/certificates/manual", {
        method: "POST",
        body: new FormData(event.currentTarget),
      });
      const payload = (await response
        .json()
        .catch(() => null)) as GenerationResponse | null;
      if (!response.ok || !payload?.success) {
        setMessage(
          payload && !payload.success
            ? payload.message
            : "ساخت گواهینامه انجام نشد.",
        );
        setErrors(
          payload && !payload.success ? (payload.fieldErrors ?? {}) : {},
        );
        return;
      }
      setResult(payload.input);
    } catch {
      setMessage("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <AdminCard>
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-6"
          encType="multipart/form-data"
        >
          <AdminSection title="اطلاعات فارسی">
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField
                label="نام"
                htmlFor="firstNameFa"
                required
                error={errors.firstNameFa}
              >
                <input
                  id="firstNameFa"
                  name="firstNameFa"
                  required
                  className={inputClassName}
                />
              </AdminField>
              <AdminField
                label="نام خانوادگی"
                htmlFor="lastNameFa"
                required
                error={errors.lastNameFa}
              >
                <input
                  id="lastNameFa"
                  name="lastNameFa"
                  required
                  className={inputClassName}
                />
              </AdminField>
            </div>
          </AdminSection>

          <AdminSection title="English Information">
            <div className="grid gap-4 sm:grid-cols-2" dir="ltr">
              <AdminField
                label="First Name"
                htmlFor="firstNameEn"
                required
                error={errors.firstNameEn}
              >
                <input
                  id="firstNameEn"
                  name="firstNameEn"
                  required
                  className={inputClassName}
                />
              </AdminField>
              <AdminField
                label="Last Name"
                htmlFor="lastNameEn"
                required
                error={errors.lastNameEn}
              >
                <input
                  id="lastNameEn"
                  name="lastNameEn"
                  required
                  className={inputClassName}
                />
              </AdminField>
            </div>
          </AdminSection>

          <AdminSection title="اطلاعات تکمیلی">
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField
                label="کد ملی"
                htmlFor="nationalCode"
                required
                error={errors.nationalCode}
              >
                <input
                  id="nationalCode"
                  name="nationalCode"
                  inputMode="numeric"
                  required
                  className={inputClassName}
                />
              </AdminField>
              <AdminField
                label="شرکت / سازمان"
                htmlFor="companyName"
                required
                error={errors.companyName}
              >
                <input
                  id="companyName"
                  name="companyName"
                  required
                  className={inputClassName}
                />
              </AdminField>
            </div>
          </AdminSection>

          <AdminSection title="دوره">
            <AdminField
              label="دوره موجود"
              htmlFor="courseId"
              required
              error={errors.courseId}
            >
              <select
                id="courseId"
                name="courseId"
                required
                defaultValue=""
                className={inputClassName}
              >
                <option value="" disabled>
                  انتخاب دوره
                </option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.title} — {course.teacher}
                  </option>
                ))}
              </select>
            </AdminField>
          </AdminSection>

          <AdminSection title="تصویر مدرس">
            <AdminField
              label="بارگذاری تصویر"
              htmlFor="instructorImage"
              description="JPEG، PNG یا WEBP، حداکثر ۵ مگابایت. تصویر فقط برای همین خروجی استفاده می‌شود."
              error={errors.instructorImage}
            >
              <input
                id="instructorImage"
                name="instructorImage"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageChange}
                className={inputClassName}
              />
            </AdminField>
            {previewUrl && (
              <div className="flex items-center gap-3 rounded-lg border bg-muted/20 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="پیش‌نمایش تصویر مدرس"
                  className="size-20 rounded-lg object-cover"
                />
                <span className="flex items-center gap-2 text-sm text-muted-foreground">
                  <ImagePlus className="size-4" aria-hidden="true" />
                  پیش‌نمایش تصویر انتخاب‌شده
                </span>
              </div>
            )}
          </AdminSection>

          {message && <AdminAlert tone="error">{message}</AdminAlert>}
          <div>
            <Button type="submit" disabled={pending || courses.length === 0}>
              {pending ? "در حال ساخت..." : "ساخت گواهینامه"}
            </Button>
          </div>
        </form>
      </AdminCard>

      {result && (
        <AdminSection
          title="پیش‌نمایش گواهینامه"
          description="برای دریافت فایل، دکمه دانلود PDF را بزنید و در پنجره چاپ گزینه ذخیره به‌صورت PDF را انتخاب کنید."
        >
          <div className="overflow-x-auto rounded-xl border bg-muted/20 p-4">
            <Certificate input={result} downloadLabel="دانلود PDF" />
          </div>
        </AdminSection>
      )}
    </div>
  );
}
