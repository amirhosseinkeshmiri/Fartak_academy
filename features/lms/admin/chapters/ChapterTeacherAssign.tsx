"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import type { ChapterTeacherCandidate } from "@/data-layer/lms/assignments/chapterTeacherOwnership";
import {
  mutationMessage,
  safelyParseMutationResponse,
} from "@/lib/clientMutation";

type Props = {
  commerceCourseId: string;
  lmsCourseId: string;
  chapterId: string;
  currentTeacher: ChapterTeacherCandidate | null;
};

export function ChapterTeacherAssign({
  commerceCourseId,
  lmsCourseId,
  chapterId,
  currentTeacher,
}: Props) {
  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<ChapterTeacherCandidate[]>(
    currentTeacher ? [currentTeacher] : [],
  );
  const [selected, setSelected] = useState(currentTeacher?.id ?? "");
  const [loading, setLoading] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [result, setResult] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);
  const router = useRouter();

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(
          `/api/lms/admin/assignments/teacher?search=${encodeURIComponent(query)}`,
          { signal: controller.signal },
        );
        const body = await response.json();
        if (!response.ok) throw new Error(body.message);
        const rows = body.candidates as ChapterTeacherCandidate[];
        setCandidates(
          currentTeacher && !rows.some((row) => row.id === currentTeacher.id)
            ? [currentTeacher, ...rows]
            : rows,
        );
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          setResult({
            tone: "error",
            message: "دریافت فهرست مدرس‌ها انجام نشد.",
          });
        }
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query, currentTeacher]);

  async function assign() {
    if (!selected || isPending) return;
    setIsPending(true);
    setResult(null);
    try {
      const response = await fetch("/api/lms/admin/assignments/teacher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commerceCourseId,
          lmsCourseId,
          chapterId,
          teacherId: selected,
        }),
      });
      const body = await safelyParseMutationResponse(response);
      setResult({
        tone: response.ok ? "success" : "error",
        message: mutationMessage(
          body,
          response.ok ? "مدرس فصل ثبت شد." : "ثبت مدرس فصل انجام نشد.",
        ),
      });
      if (response.ok) router.refresh();
    } catch {
      setResult({
        tone: "error",
        message: "ارتباط با سرور برقرار نشد. دوباره تلاش کنید.",
      });
    } finally {
      setIsPending(false);
    }
  }

  async function remove() {
    if (
      !currentTeacher ||
      isPending ||
      !confirm("تخصیص مدرس از این فصل حذف شود؟")
    )
      return;
    setIsPending(true);
    setResult(null);
    try {
      const params = new URLSearchParams({ commerceCourseId, lmsCourseId });
      const response = await fetch(
        `/api/lms/admin/assignments/teacher/${chapterId}?${params}`,
        { method: "DELETE" },
      );
      const body = await safelyParseMutationResponse(response);
      setResult({
        tone: response.ok ? "success" : "error",
        message: mutationMessage(
          body,
          response.ok ? "مدرس فصل حذف شد." : "حذف مدرس فصل انجام نشد.",
        ),
      });
      if (response.ok) setSelected("");
      if (response.ok) router.refresh();
    } catch {
      setResult({
        tone: "error",
        message: "ارتباط با سرور برقرار نشد. دوباره تلاش کنید.",
      });
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="space-y-2">
      <label
        className="block text-xs font-medium"
        htmlFor={`teacher-search-${chapterId}`}
      >
        جست‌وجوی مدرس
      </label>
      <input
        id={`teacher-search-${chapterId}`}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="نام، موبایل یا ایمیل"
        className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <label className="sr-only" htmlFor={`teacher-select-${chapterId}`}>
        انتخاب مدرس فصل
      </label>
      <select
        id={`teacher-select-${chapterId}`}
        value={selected}
        onChange={(event) => setSelected(event.target.value)}
        disabled={loading || isPending}
        className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="">
          {loading
            ? "در حال دریافت..."
            : candidates.length === 0
              ? "مدرسی یافت نشد"
              : "یک مدرس انتخاب کنید"}
        </option>
        {candidates.map((teacher) => (
          <option key={teacher.id} value={teacher.id}>
            {teacher.name} — {teacher.phone}
          </option>
        ))}
      </select>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={assign}
          disabled={!selected || isPending}
        >
          {isPending
            ? "در حال ثبت..."
            : currentTeacher
              ? "تغییر مدرس"
              : "تعیین مدرس"}
        </Button>
        {currentTeacher && (
          <Button
            size="sm"
            variant="destructive"
            onClick={remove}
            disabled={isPending}
          >
            حذف تخصیص
          </Button>
        )}
      </div>
      {result && (
        <p
          role="status"
          className={
            result.tone === "success"
              ? "text-xs text-emerald-700"
              : "text-xs text-destructive"
          }
        >
          {result.message}
        </p>
      )}
    </div>
  );
}
