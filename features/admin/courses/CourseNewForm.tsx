"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { CourseImage } from "@/components/CourseImage";
import Link from "next/link";
import {
  COURSE_COMMERCIAL_STATUSES,
  COURSE_COMMERCIAL_STATUS_LABELS,
  DEFAULT_COURSE_COMMERCIAL_STATUS,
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
    name: "sign_href",
    label: "آدرس امضای مدرس",
    type: "text",
    required: false,
  },
  {
    name: "spot_license",
    label: "شناسه دوره اسپات پلیر (Course ID)",
    type: "text",
    required: false,
  },
] as const;

type FieldName = (typeof TEXT_FIELDS)[number]["name"];

type Props = {
  createAction: (formData: FormData) => Promise<void>;
};

export function CourseNewForm({ createAction }: Props) {
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [saveError, setSaveError] = useState("");

  // Keep a ref to each named input so we can read href at upload time.
  const inputRefs = useRef<Partial<Record<FieldName, HTMLInputElement | null>>>(
    {},
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadError("");

    // Use the current href value for deterministic naming ({href}.{ext}).
    const hrefValue = inputRefs.current.href?.value.trim() ?? "";

    const fd = new FormData();
    fd.append("file", file);
    if (hrefValue) fd.append("courseHref", hrefValue);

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

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isPending) return;
    const fd = new FormData(e.currentTarget);
    // imageUrl may be empty for courses with no image — that becomes NULL in the DB.
    fd.set("image", imageUrl);
    setIsPending(true);
    setSaveError("");
    try {
      await createAction(fd);
    } catch {
      setSaveError("ذخیره دوره انجام نشد. دوباره تلاش کنید.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <h1 className="text-2xl font-bold">افزودن دوره جدید</h1>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 border rounded-xl p-6"
      >
        {TEXT_FIELDS.map((f) => (
          <div key={f.name} className="flex flex-col gap-1">
            <label className="text-sm font-medium">{f.label}</label>
            <input
              ref={(el) => {
                inputRefs.current[f.name] = el;
              }}
              name={f.name}
              type={f.type}
              required={f.required}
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
              value={0}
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
              defaultValue={0}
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

        {/* توضیحات */}
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">توضیحات</label>
          <textarea
            name="description"
            rows={4}
            className="border rounded-lg px-3 py-2 bg-background text-sm resize-none"
          />
        </div>

        {/* وضعیت */}
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">وضعیت</label>
          <select
            name="status"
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
            defaultValue={DEFAULT_COURSE_COMMERCIAL_STATUS}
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
            {isPending ? "در حال ذخیره..." : "ذخیره دوره"}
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
