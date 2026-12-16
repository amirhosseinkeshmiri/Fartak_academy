"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { LmsCourse } from "@/features/lms/courses/types/lmsCourse";
import { LmsCourseImage } from "@/components/LmsCourseImage";

const TEXT_FIELDS = [
  { name: "title", label: "عنوان دوره (فارسی)", type: "text", required: true },
  {
    name: "title_en",
    label: "عنوان دوره (انگلیسی)",
    type: "text",
    required: false,
  },
  { name: "slug", label: "آدرس صفحه", type: "text", required: true },
  { name: "price", label: "قیمت (تومان)", type: "number", required: true },
  {
    name: "instructor_name",
    label: "نام مدرس اصلی",
    type: "text",
    required: false,
  },
] as const;

type Props = {
  course: LmsCourse;
  updateAction: (formData: FormData) => Promise<void>;
};

export function LmsCourseEditForm({ course, updateAction }: Props) {
  const [imageUrl, setImageUrl] = useState(course.image ?? "");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [saveError, setSaveError] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError("");

    const fd = new FormData();
    fd.append("file", file);
    fd.append("uploadType", "lms-course");
    fd.append("courseHref", course.slug);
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

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isPending) return;
    const fd = new FormData(e.currentTarget);
    fd.set("image", imageUrl);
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
      <h1 className="text-2xl font-bold">ویرایش توانا</h1>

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
                (course[f.name as keyof LmsCourse] as string | number | null) ??
                ""
              }
              className="border rounded-lg px-3 py-2 bg-background text-sm"
            />
          </div>
        ))}

        {/* تصویر بنر */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium">تصویر بنر</label>
          {imageUrl && (
            <div className="relative w-full h-48 rounded-lg overflow-hidden border">
              <LmsCourseImage
                src={imageUrl}
                alt="پیش‌نمایش"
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
            defaultValue={course.description ?? ""}
            className="border rounded-lg px-3 py-2 bg-background text-sm resize-none"
          />
        </div>

        {/* بیوگرافی مدرس */}
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">بیوگرافی مدرس</label>
          <textarea
            name="instructor_bio"
            rows={3}
            defaultValue={course.instructor_bio ?? ""}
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
            <option value="draft">پیش‌نویس</option>
            <option value="published">منتشر شده</option>
            <option value="archived">آرشیو</option>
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
          <a href="/admin/lms/courses">
            <Button type="button" variant="outline">
              انصراف
            </Button>
          </a>
        </div>
      </form>
    </div>
  );
}
