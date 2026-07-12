"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Paperclip, X, Send, CheckCircle, RotateCcw } from "lucide-react";
import type { LmsSubmission } from "@/data-layer/lms/tasks/getSubmissions";

type Props = {
  taskId: string;
  maxScore: number;
  existingSubmission: LmsSubmission | null;
};

const STATUS_LABELS: Record<string, string> = {
  submitted:  "ارسال‌شده",
  reviewing:  "در حال بررسی",
  graded:     "نمره‌گذاری‌شده",
  returned:   "بازگشت‌داده‌شده",
};

const STATUS_COLORS: Record<string, string> = {
  submitted:  "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  reviewing:  "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  graded:     "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  returned:   "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

export function TaskSubmitForm({ taskId, maxScore, existingSubmission }: Props) {
  const [sub, setSub] = useState<LmsSubmission | null>(existingSubmission);
  const [text, setText]       = useState(existingSubmission?.content ?? "");
  const [file, setFile]       = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [editing, setEditing] = useState(!existingSubmission);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleSubmit() {
    if (!text.trim() && !file) { setError("ارسال باید متن یا فایل داشته باشد"); return; }
    setLoading(true);
    setError(null);
    setSuccess(false);
    try {
      const fd = new FormData();
      if (text.trim()) fd.append("content", text.trim());
      if (file)        fd.append("file", file);

      const r = await fetch(`/api/lms/tasks/${taskId}/submit`, { method: "POST", body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "خطا در ارسال");

      // Refresh submission
      const sr = await fetch(`/api/lms/tasks/${taskId}/submissions`);
      const sj = await sr.json();
      setSub(sj.submission);
      setFile(null);
      setSuccess(true);
      setEditing(false);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "خطا");
    } finally {
      setLoading(false);
    }
  }

  if (!editing && sub) {
    return (
      <div className="border rounded-xl p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_COLORS[sub.status]}`}>
            {STATUS_LABELS[sub.status]}
          </span>
          {(sub.status === "returned" || sub.status === "submitted") && (
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
              <RotateCcw className="w-3.5 h-3.5 me-1" />
              ارسال مجدد
            </Button>
          )}
        </div>

        {sub.content && (
          <p className="text-sm whitespace-pre-wrap bg-muted/50 rounded-lg px-3 py-2">{sub.content}</p>
        )}
        {sub.file_url && (
          <a
            href={sub.file_url}
            download={sub.file_name ?? true}
            className="text-sm text-primary hover:underline flex items-center gap-1.5"
          >
            <Paperclip className="w-3.5 h-3.5" /> {sub.file_name ?? "فایل"}
          </a>
        )}

        {sub.status === "graded" && (
          <div className="border rounded-lg px-4 py-3 bg-green-50/50 dark:bg-green-900/10 flex flex-col gap-1">
            <p className="text-sm font-semibold text-green-700 dark:text-green-400">
              نمره: {sub.score ?? "—"} از {maxScore}
            </p>
            {sub.feedback && (
              <p className="text-sm text-muted-foreground">{sub.feedback}</p>
            )}
          </div>
        )}

        {sub.status === "returned" && sub.feedback && (
          <div className="border rounded-lg px-4 py-3 bg-red-50/50 dark:bg-red-900/10">
            <p className="text-sm text-red-700 dark:text-red-400">{sub.feedback}</p>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          ارسال: {new Date(sub.submitted_at).toLocaleDateString("fa-IR")}
        </p>
      </div>
    );
  }

  return (
    <div className="border rounded-xl p-4 flex flex-col gap-3">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="پاسخ خود را اینجا بنویسید..."
        rows={4}
        className="w-full resize-none bg-muted/50 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
      />

      <input
        ref={fileRef}
        type="file"
        className="hidden"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.jpg,.jpeg,.png"
      />

      {file ? (
        <div className="flex items-center gap-2 text-sm border rounded-lg px-3 py-2 bg-muted/50">
          <Paperclip className="w-4 h-4 text-muted-foreground shrink-0" />
          <span className="flex-1 truncate">{file.name}</span>
          <button onClick={() => setFile(null)} type="button">
            <X className="w-4 h-4 text-muted-foreground hover:text-foreground" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors w-fit"
        >
          <Paperclip className="w-4 h-4" /> پیوست فایل
        </button>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}
      {success && (
        <p className="text-xs text-green-600 flex items-center gap-1">
          <CheckCircle className="w-3.5 h-3.5" /> تکلیف با موفقیت ارسال شد
        </p>
      )}

      <div className="flex gap-2">
        <Button onClick={handleSubmit} disabled={loading}>
          <Send className="w-4 h-4 me-1.5" />
          {loading ? "در حال ارسال..." : "ارسال تکلیف"}
        </Button>
        {sub && (
          <Button variant="outline" onClick={() => setEditing(false)}>انصراف</Button>
        )}
      </div>
    </div>
  );
}
