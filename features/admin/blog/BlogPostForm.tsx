"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { BlogImage } from "@/components/BlogImage";

type Props = {
  mode: "new" | "edit";
  action: (formData: FormData) => Promise<void>;
  initial?: {
    title: string;
    excerpt: string;
    content: string;
    category: string;
    image: string | null;
    status: string;
  };
};

export function BlogPostForm({ mode, action, initial }: Props) {
  const [imageUrl, setImageUrl] = useState(initial?.image ?? "");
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
    fd.append("uploadType", "blog");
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
      await action(fd);
    } catch {
      setSaveError("ذخیره مقاله انجام نشد. دوباره تلاش کنید.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <h1 className="text-2xl font-bold">
        {mode === "new" ? "افزودن مقاله جدید" : "ویرایش مقاله"}
      </h1>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 border rounded-xl p-6"
      >
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">عنوان مقاله</label>
          <input
            name="title"
            type="text"
            required
            defaultValue={initial?.title}
            className="border rounded-lg px-3 py-2 bg-background text-sm"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">دسته‌بندی</label>
          <input
            name="category"
            type="text"
            defaultValue={initial?.category}
            className="border rounded-lg px-3 py-2 bg-background text-sm"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">
            خلاصه (در آرشیو نمایش داده می‌شود)
          </label>
          <textarea
            name="excerpt"
            rows={2}
            defaultValue={initial?.excerpt}
            className="border rounded-lg px-3 py-2 bg-background text-sm resize-none"
          />
        </div>

        {/* تصویر مقاله */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium">تصویر مقاله</label>

          {imageUrl && (
            <div className="relative w-full h-48 rounded-lg overflow-hidden border">
              <BlogImage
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

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">متن مقاله</label>
          <textarea
            name="content"
            rows={12}
            required
            defaultValue={initial?.content}
            className="border rounded-lg px-3 py-2 bg-background text-sm resize-y leading-relaxed"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">وضعیت</label>
          <select
            name="status"
            defaultValue={initial?.status ?? "published"}
            className="border rounded-lg px-3 py-2 bg-background text-sm"
          >
            <option value="published">منتشر شده</option>
            <option value="draft">پیش‌نویس</option>
          </select>
        </div>

        {saveError && (
          <p role="alert" className="text-sm text-destructive">
            {saveError}
          </p>
        )}
        <div className="flex gap-3 mt-2">
          <Button type="submit" disabled={isPending || uploading}>
            {isPending ? "در حال ذخیره..." : "ذخیره مقاله"}
          </Button>
          <a href="/admin/blog">
            <Button type="button" variant="outline">
              انصراف
            </Button>
          </a>
        </div>
      </form>
    </div>
  );
}
