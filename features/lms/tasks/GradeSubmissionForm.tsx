"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CheckCircle, RotateCcw, Eye } from "lucide-react";
import type { LmsSubmission } from "@/data-layer/lms/tasks/getSubmissions";
import type { LmsSubmissionRevision } from "@/data-layer/lms/tasks/getSubmissionRevisions";
import { SubmissionRevisionHistory } from "./TaskSubmitForm";

type Props = {
  submission: LmsSubmission;
  maxScore: number;
  onUpdated?: (updated: LmsSubmission) => void;
  revisions?: LmsSubmissionRevision[];
};

const STATUS_LABELS: Record<string, string> = {
  submitted:  "ارسال‌شده",
  reviewing:  "در حال بررسی",
  graded:     "نمره‌گذاری‌شده",
  returned:   "بازگشت‌داده‌شده",
};

const STATUS_COLORS: Record<string, string> = {
  submitted:  "bg-blue-100 text-blue-700",
  reviewing:  "bg-yellow-100 text-yellow-700",
  graded:     "bg-green-100 text-green-700",
  returned:   "bg-red-100 text-red-700",
};

export function GradeSubmissionForm({
  submission: initialSub,
  maxScore,
  onUpdated,
  revisions = [],
}: Props) {
  const [sub, setSub]         = useState<LmsSubmission>(initialSub);
  const [open, setOpen]       = useState(false);
  const [status, setStatus]   = useState<"reviewing" | "graded" | "returned">("graded");
  const [score, setScore]     = useState<string>(initialSub.score?.toString() ?? "");
  const [feedback, setFeedback] = useState(initialSub.feedback ?? "");
  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState<string | null>(null);

  async function markReviewing() {
    setSaving(true);
    setError(null);
    try {
      const r = await fetch(`/api/lms/submissions/${sub.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "reviewing" }),
      });
      if (!r.ok) throw new Error((await r.json()).error);
      const updated = { ...sub, status: "reviewing" as const };
      setSub(updated);
      onUpdated?.(updated);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "ثبت وضعیت انجام نشد. لطفاً دوباره تلاش کنید.",
      );
    } finally { setSaving(false); }
  }

  async function handleGrade() {
    if (status === "graded" && !score) { setError("نمره الزامی است"); return; }
    setSaving(true);
    setError(null);
    try {
      const r = await fetch(`/api/lms/submissions/${sub.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          score: score ? Number(score) : null,
          feedback: feedback || null,
        }),
      });
      if (!r.ok) throw new Error((await r.json()).error);
      const updated = { ...sub, status, score: score ? Number(score) : null, feedback };
      setSub(updated as LmsSubmission);
      onUpdated?.(updated as LmsSubmission);
      setOpen(false);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "خطا");
    } finally { setSaving(false); }
  }

  return (
    <div className="border rounded-xl p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-medium text-sm">{sub.student_name}</p>
          <p className="text-xs text-muted-foreground">{sub.student_phone}</p>
        </div>
        <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${STATUS_COLORS[sub.status] ?? ""}`}>
          {STATUS_LABELS[sub.status] ?? sub.status}
        </span>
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
          دانلود فایل {sub.file_name && `— ${sub.file_name}`}
        </a>
      )}

      {sub.status === "graded" && (
        <p className="text-sm font-semibold text-green-700 dark:text-green-400">
          نمره: {sub.score} از {maxScore}
          {sub.feedback && <span className="font-normal text-muted-foreground mr-2">{sub.feedback}</span>}
        </p>
      )}

      <p className="text-xs text-muted-foreground">
        ارسال: {new Date(sub.submitted_at).toLocaleDateString("fa-IR")}
      </p>
      <SubmissionRevisionHistory revisions={revisions} />

      {/* Action buttons */}
      {sub.status === "submitted" && !open && (
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={markReviewing} disabled={saving}>
            <Eye className="w-3.5 h-3.5 me-1" />
            شروع بررسی
          </Button>
          <Button size="sm" onClick={() => { setStatus("graded"); setOpen(true); }}>
            <CheckCircle className="w-3.5 h-3.5 me-1" />
            نمره‌گذاری
          </Button>
        </div>
      )}
      {sub.status === "reviewing" && !open && (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => { setStatus("graded"); setOpen(true); }}>
            <CheckCircle className="w-3.5 h-3.5 me-1" />
            ثبت نمره
          </Button>
          <Button size="sm" variant="outline" onClick={() => { setStatus("returned"); setOpen(true); }}>
            <RotateCcw className="w-3.5 h-3.5 me-1" />
            برگشت برای اصلاح
          </Button>
        </div>
      )}
      {sub.status === "graded" && !open && (
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>ویرایش نمره</Button>
      )}

      {open && (
        <div className="border-t pt-3 flex flex-col gap-3">
          <div className="flex gap-2">
            {(["graded", "returned"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                  status === s ? "bg-primary text-primary-foreground border-primary" : "border-border"
                }`}
              >
                {STATUS_LABELS[s]}
              </button>
            ))}
          </div>

          {status === "graded" && (
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={maxScore}
                value={score}
                onChange={(e) => setScore(e.target.value)}
                className="border rounded-lg px-3 py-2 text-sm w-24 bg-background"
                placeholder={`نمره (0–${maxScore})`}
              />
              <span className="text-sm text-muted-foreground">از {maxScore}</span>
            </div>
          )}

          <textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="بازخورد (اختیاری)"
            rows={2}
            className="resize-none border rounded-lg px-3 py-2 text-sm bg-muted/50 focus:outline-none focus:ring-2 focus:ring-primary/30"
          />

          {error && <p className="text-xs text-destructive">{error}</p>}

          <div className="flex gap-2">
            <Button size="sm" onClick={handleGrade} disabled={saving}>
              {saving ? "ذخیره..." : "ثبت"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setOpen(false)}>انصراف</Button>
          </div>
        </div>
      )}
    </div>
  );
}
