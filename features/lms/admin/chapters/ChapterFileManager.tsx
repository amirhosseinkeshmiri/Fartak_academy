"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Paperclip, Trash2, Upload } from "lucide-react";

type FileRow = {
  id: string;
  name: string;
  url: string;
  size_bytes: number | null;
  uploaded_at: string;
};

function protectedFileHref(url: string): string {
  return `/api/lms/files/${url.replace("/lms/files/", "")}`;
}

function formatBytes(n: number | null): string {
  if (!n) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}

export function ChapterFileManager({ chapterId }: { chapterId: string }) {
  const [files, setFiles] = useState<FileRow[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const loadFiles = useCallback(async () => {
    try {
      const res = await fetch(`/api/lms/admin/chapters/${chapterId}/files`);
      if (!res.ok) throw new Error("request failed");
      const json = await res.json();
      setFiles(json.files ?? []);
    } catch {
      setError("دریافت فهرست فایل‌ها انجام نشد. دوباره تلاش کنید.");
    }
  }, [chapterId]);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || uploading) return;
    setUploading(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/lms/admin/chapters/${chapterId}/files`, {
        method: "POST",
        body: fd,
      });
      if (!res.ok) throw new Error();
      await loadFiles();
    } catch {
      setError("بارگذاری فایل انجام نشد. دوباره تلاش کنید.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleDelete(fileId: string, name: string) {
    if (
      !confirm(`فایل «${name}» برای همیشه حذف شود؟ این عملیات برگشت‌پذیر نیست.`)
    )
      return;
    await fetch(`/api/lms/admin/chapters/${chapterId}/files?fileId=${fileId}`, {
      method: "DELETE",
    });
    await loadFiles();
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-1">
          <Paperclip className="w-4 h-4" /> فایل‌های آموزشی
        </h3>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
        >
          <Upload className="w-3.5 h-3.5 mr-1" />
          {uploading ? "آپلود..." : "افزودن فایل"}
        </Button>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={handleUpload}
        />
      </div>
      {error && <p className="text-xs text-red-500">{error}</p>}
      {files.length === 0 ? (
        <p className="text-xs text-muted-foreground">هیچ فایلی پیوست نشده</p>
      ) : (
        <ul className="divide-y border rounded-lg">
          {files.map((f) => (
            <li
              key={f.id}
              className="flex items-center justify-between px-3 py-2 text-xs"
            >
              <a
                href={protectedFileHref(f.url)}
                target="_blank"
                rel="noreferrer"
                className="hover:underline text-primary truncate max-w-xs"
              >
                {f.name}
              </a>
              <div className="flex items-center gap-3 shrink-0 mr-2">
                <span className="text-muted-foreground">
                  {formatBytes(f.size_bytes)}
                </span>
                <button
                  type="button"
                  onClick={() => handleDelete(f.id, f.name)}
                  className="text-red-500 hover:text-red-700"
                  aria-label={`حذف فایل ${f.name}`}
                  title="حذف فایل"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
