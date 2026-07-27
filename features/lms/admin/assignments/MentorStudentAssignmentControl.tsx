"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { MentorCandidate } from "@/data-layer/lms/assignments/mentorCommunicationAdmin";

export function MentorStudentAssignmentControl({
  courseId,
  studentId,
  assignmentId,
  currentMentor,
}: {
  courseId: string;
  studentId: string;
  assignmentId: string | null;
  currentMentor: MentorCandidate | null;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<MentorCandidate[]>(
    currentMentor ? [currentMentor] : [],
  );
  const [selected, setSelected] = useState(currentMentor?.id ?? "");
  const [loading, setLoading] = useState(false);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(
          `/api/lms/admin/assignments/mentor?search=${encodeURIComponent(query)}`,
          { signal: controller.signal },
        );
        const body = await response.json();
        if (!response.ok) throw new Error();
        const rows = body.candidates as MentorCandidate[];
        setOptions(
          currentMentor && !rows.some((row) => row.id === currentMentor.id)
            ? [currentMentor, ...rows]
            : rows,
        );
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          setMessage("دریافت فهرست منتورها انجام نشد.");
        }
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, currentMentor]);

  function assign() {
    if (!selected) return;
    startTransition(async () => {
      setMessage("");
      const response = await fetch("/api/lms/admin/assignments/mentor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mentorId: selected, studentId, courseId }),
      });
      const body = await response.json();
      setMessage(body.message ?? "ثبت تخصیص انجام نشد.");
      if (response.ok) router.refresh();
    });
  }

  function remove() {
    if (!assignmentId || !confirm("تخصیص منتور این دانشجو حذف شود؟")) return;
    startTransition(async () => {
      const params = new URLSearchParams({ studentId, courseId });
      const response = await fetch(
        `/api/lms/admin/assignments/mentor/${assignmentId}?${params}`,
        { method: "DELETE" },
      );
      const body = await response.json();
      setMessage(body.message ?? "حذف تخصیص انجام نشد.");
      if (response.ok) {
        setSelected("");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-2">
      <label htmlFor={`mentor-search-${studentId}`} className="text-xs font-medium">
        جست‌وجوی منتور
      </label>
      <input
        id={`mentor-search-${studentId}`}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="نام، موبایل یا ایمیل"
        className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <label htmlFor={`mentor-select-${studentId}`} className="sr-only">
        انتخاب منتور
      </label>
      <select
        id={`mentor-select-${studentId}`}
        value={selected}
        onChange={(event) => setSelected(event.target.value)}
        disabled={loading || pending}
        className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
      >
        <option value="">
          {loading ? "در حال دریافت..." : options.length ? "انتخاب منتور" : "منتوری یافت نشد"}
        </option>
        {options.map((mentor) => (
          <option key={mentor.id} value={mentor.id}>
            {mentor.name} — {mentor.phone}
          </option>
        ))}
      </select>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={assign} disabled={!selected || pending}>
          {pending ? "در حال ثبت..." : currentMentor ? "تغییر منتور" : "تعیین منتور"}
        </Button>
        {assignmentId && (
          <Button size="sm" variant="destructive" onClick={remove} disabled={pending}>
            حذف تخصیص
          </Button>
        )}
      </div>
      {message && <p role="status" className="text-xs text-muted-foreground">{message}</p>}
    </div>
  );
}
