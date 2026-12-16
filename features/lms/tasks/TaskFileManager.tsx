"use client";

import { useRef, useState } from "react";
import { Download, Paperclip, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LmsTaskFile } from "@/data-layer/lms/tasks/getTaskFiles";

function formatBytes(value: number | null): string {
  if (value === null) return "—";
  if (value < 1024 * 1024) return `${Math.ceil(value / 1024)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

export function TaskFileManager({
  taskId,
  initialFiles,
}: {
  taskId: string;
  initialFiles: LmsTaskFile[];
}) {
  const [files, setFiles] = useState(initialFiles);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function upload(file: File | undefined) {
    if (!file || pending) return;
    setPending(true);
    setError(null);
    try {
      const data = new FormData();
      data.append("file", file);
      const response = await fetch(`/api/lms/tasks/${taskId}/files`, {
        method: "POST",
        body: data,
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setFiles((current) => [...current, body.file]);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "بارگذاری فایل انجام نشد. لطفاً دوباره تلاش کنید.",
      );
    } finally {
      setPending(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function remove(fileId: string) {
    if (pending || !confirm("این فایل تکلیف حذف شود؟")) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/lms/tasks/${taskId}/files?fileId=${encodeURIComponent(fileId)}`,
        { method: "DELETE" },
      );
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setFiles((current) => current.filter((file) => file.id !== fileId));
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "حذف فایل انجام نشد. لطفاً دوباره تلاش کنید.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="rounded-xl border p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-semibold">
            <Paperclip className="size-4" aria-hidden="true" />
            فایل‌های صورت تکلیف
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            PDF، Word، Excel، ZIP، PNG یا JPG تا ۵۰ مگابایت
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => inputRef.current?.click()}
        >
          <Upload aria-hidden="true" />
          {pending ? "در حال انجام..." : "افزودن فایل"}
        </Button>
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.zip,.png,.jpg,.jpeg"
          onChange={(event) => void upload(event.target.files?.[0])}
        />
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {files.length === 0 ? (
        <p className="mt-4 rounded-lg bg-muted/40 p-3 text-sm text-muted-foreground">
          هنوز فایلی به این تکلیف پیوست نشده است.
        </p>
      ) : (
        <ul className="mt-4 divide-y rounded-lg border">
          {files.map((file) => (
            <li
              key={file.id}
              className="flex items-center justify-between gap-3 p-3 text-sm"
            >
              <a
                href={`/api/lms/task-files/${file.id}`}
                className="flex min-w-0 items-center gap-2 text-primary hover:underline"
              >
                <Download className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{file.original_name}</span>
              </a>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {formatBytes(file.size_bytes)}
                </span>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => void remove(file.id)}
                  className="rounded p-1 text-destructive hover:bg-destructive/10"
                  aria-label={`حذف فایل ${file.original_name}`}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
