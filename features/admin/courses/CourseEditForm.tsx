"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { AdminCourse, courseType } from "@/features/courses/types/course";
import { CourseImage } from "@/components/CourseImage";
import { publicImageProxyUrl } from "@/lib/publicImagePath";
import Image from "next/image";
import Link from "next/link";
import {
  COURSE_COMMERCIAL_STATUSES,
  COURSE_COMMERCIAL_STATUS_LABELS,
} from "@/lib/courseCommercialStatus";

const TEXT_FIELDS = [
  { name: "title", label: "عنوان دوره (فارسی)", type: "text", required: true },
  {
    name: "title_en",
    label: "عنوان دوره (انگلیسی)",
    type: "text",
    required: true,
  },
  { name: "teacher", label: "نام مدرس", type: "text", required: true },
  { name: "href", label: "آدرس صفحه", type: "text", required: true },
  { name: "price", label: "قیمت (تومان)", type: "number", required: true },
  {
    name: "duration",
    label: "مدت زمان (ساعت)",
    type: "number",
    required: true,
  },
  {
    name: "spot_license",
    label: "شناسه دوره اسپات پلیر (Course ID)",
    type: "text",
    required: false,
  },
] as const;

type Props = {
  course: AdminCourse;
  updateAction: (formData: FormData) => Promise<void>;
};

export function CourseEditForm({ course, updateAction }: Props) {
  const [imageUrl, setImageUrl] = useState(course.image ?? "");
  const [signUrl, setSignUrl] = useState(course.sign_href ?? "");
  const [uploading, setUploading] = useState(false);
  const [uploadingSign, setUploadingSign] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [signError, setSignError] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [saveError, setSaveError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const signInputRef = useRef<HTMLInputElement>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadError("");

    const fd = new FormData();
    fd.append("file", file);
    fd.append("courseHref", course.href);
    if (imageUrl) fd.append("oldPath", imageUrl);

    try {
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error();
      setImageUrl(json.url);
    } catch {
      setUploadError("خطا در آپلود تصویر");
    } finally {
      setUploading(false);
    }
  }

  async function handleSignChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingSign(true);
    setSignError("");

    const fd = new FormData();
    fd.append("file", file);
    fd.append("courseHref", course.href);
    fd.append("uploadType", "sign");
    // oldPath only if the current value is a full URL path (uploaded previously).
    if (signUrl.startsWith("/")) fd.append("oldPath", signUrl);

    try {
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error();
      setSignUrl(json.url);
    } catch {
      setSignError("خطا در آپلود امضا");
    } finally {
      setUploadingSign(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isPending) return;
    const fd = new FormData(e.currentTarget);
    fd.set("image", imageUrl);
    fd.set("sign_href", signUrl);
    setIsPending(true);
    setSaveError("");
    try {
      await updateAction(fd);
    } catch {
      setSaveError("ذخیره تغییرات انجام نشد. دوباره تلاش کنید.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <h1 className="text-2xl font-bold">ویرایش دوره</h1>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 border rounded-xl p-6"
      >
        {TEXT_FIELDS.map((f) => (
          <div key={f.name} className="flex flex-col gap-1">
            <label className="text-sm font-medium">{f.label}</label>
            <input
              name={f.name}
              type={f.type}
              required={f.required}
              defaultValue={
                course[f.name as keyof courseType] as string | number
              }
              className="border rounded-lg px-3 py-2 bg-background text-sm"
            />
          </div>
        ))}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium">
              تعداد دانشجویان ثبت‌نام‌شده واقعی (Actual enrolled students)
            </label>
            <input
              type="number"
              value={course.actual_student_count}
              readOnly
              aria-readonly="true"
              className="border rounded-lg px-3 py-2 bg-muted text-sm text-muted-foreground"
            />
            <p className="text-xs text-muted-foreground">
              این مقدار از ثبت‌نام‌های واقعی محاسبه می‌شود.
            </p>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium">
              تعداد دانشجویان عمومی (Public student count)
            </label>
            <input
              name="display_student_count"
              type="number"
              min={0}
              step={1}
              defaultValue={course.display_student_count}
              required
              className="border rounded-lg px-3 py-2 bg-background text-sm"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">تاریخ نمایش دوره</label>
          <input
            name="display_course_date"
            type="date"
            defaultValue={course.display_course_date}
            required
            className="border rounded-lg px-3 py-2 bg-background text-sm"
          />
        </div>

        {/* تصویر دوره */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium">تصویر دوره</label>

          {imageUrl && (
            <div className="relative w-full h-48 rounded-lg overflow-hidden border">
              <CourseImage
                src={imageUrl}
                alt="پیش‌نمایش تصویر"
                className="object-cover"
                sizes="(max-width: 767px) calc(100vw - 8.125rem), (max-width: 959px) calc(100vw - 21.125rem), 622px"
              />
            </div>
          )}

          <div className="flex gap-2 items-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? "در حال آپلود..." : "انتخاب تصویر"}
            </Button>
            {imageUrl && (
              <span className="text-xs text-muted-foreground truncate max-w-xs">
                {imageUrl}
              </span>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleFileChange}
          />

          {uploadError && <p className="text-xs text-red-500">{uploadError}</p>}
        </div>

        {/* امضای مدرس */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium">امضای مدرس</label>

          {signUrl && (
            <div className="relative w-48 h-24 rounded-lg overflow-hidden border bg-white">
              <Image
                src={publicImageProxyUrl(
                  signUrl.startsWith("/")
                    ? signUrl
                    : `/images/courses/signs/${signUrl}.jpg`,
                  "course",
                )}
                alt="پیش‌نمایش امضا"
                width={192}
                height={96}
                unoptimized
                className="object-contain w-full h-full"
              />
            </div>
          )}

          <div className="flex gap-2 items-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => signInputRef.current?.click()}
              disabled={uploadingSign}
            >
              {uploadingSign ? "در حال آپلود..." : "انتخاب امضا"}
            </Button>
            {signUrl && (
              <span className="text-xs text-muted-foreground truncate max-w-xs">
                {signUrl}
              </span>
            )}
          </div>

          <input
            ref={signInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleSignChange}
          />

          {signError && <p className="text-xs text-red-500">{signError}</p>}
        </div>

        {/* توضیحات */}
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">توضیحات</label>
          <textarea
            name="description"
            rows={4}
            defaultValue={course.description}
            className="border rounded-lg px-3 py-2 bg-background text-sm resize-none"
          />
        </div>

        {/* وضعیت */}
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">وضعیت</label>
          <select
            name="status"
            defaultValue={course.status}
            className="border rounded-lg px-3 py-2 bg-background text-sm"
          >
            <option value="active">فعال</option>
            <option value="soon">به‌زودی</option>
            <option value="inactive">غیرفعال</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">وضعیت تجاری دوره</label>
          <select
            name="commercial_status"
            defaultValue={course.commercial_status}
            className="border rounded-lg px-3 py-2 bg-background text-sm"
          >
            {COURSE_COMMERCIAL_STATUSES.map((status) => (
              <option key={status} value={status}>
                {COURSE_COMMERCIAL_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>

        {saveError && (
          <p role="alert" className="text-sm text-destructive">
            {saveError}
          </p>
        )}
        <div className="flex gap-3 mt-2">
          <Button type="submit" disabled={isPending || uploading}>
            {isPending ? "در حال ذخیره..." : "ذخیره تغییرات"}
          </Button>
          <Link href="/admin/courses">
            <Button type="button" variant="outline">
              انصراف
            </Button>
          </Link>
        </div>
      </form>
    </div>
  );
}
