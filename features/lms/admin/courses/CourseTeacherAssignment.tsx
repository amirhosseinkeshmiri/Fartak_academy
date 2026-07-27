"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import type {
  CourseTeacherAssignment as Assignment,
  CourseTeacherCandidate,
} from "@/data-layer/lms/assignments/courseTeacherAssignments";

type Props = {
  courseId: string;
  initialAssignment: Assignment | null;
  candidates: CourseTeacherCandidate[];
};

function displayName(user: {
  first_name: string | null;
  last_name: string | null;
  phone: string;
}) {
  const name = `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim();
  return name || user.phone;
}

const roleLabel: Record<string, string> = {
  user: "کاربر",
  teacher: "استاد",
  admin: "مدیر",
};

export function CourseTeacherAssignment({
  courseId,
  initialAssignment,
  candidates,
}: Props) {
  const [assignment, setAssignment] = useState(initialAssignment);
  const [teacherId, setTeacherId] = useState(
    initialAssignment?.teacher_id ?? "",
  );
  const [search, setSearch] = useState("");
  const [searchCandidates, setSearchCandidates] = useState<
    CourseTeacherCandidate[] | null
  >(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    const value = search.trim();
    if (!value) {
      setSearchCandidates(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          resource: "candidates",
          search: value,
        });
        const response = await fetch(
          `/api/lms/admin/assignments/course-teacher?${params}`,
          { signal: controller.signal },
        );
        const body = await response.json();
        if (!response.ok || !body.success) {
          throw new Error(body.error?.message ?? "جستجوی کاربران انجام نشد.");
        }
        setSearchCandidates(body.candidates);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setMessage({
          kind: "error",
          text:
            error instanceof Error ? error.message : "جستجوی کاربران انجام نشد.",
        });
      }
    }, 300);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [search]);

  const visibleCandidates = useMemo(() => {
    const value = search.trim().toLocaleLowerCase("fa");
    if (!value) return candidates;
    const source = searchCandidates ?? candidates;
    return source.filter((candidate) =>
      [
        candidate.phone,
        candidate.first_name ?? "",
        candidate.last_name ?? "",
      ]
        .join(" ")
        .toLocaleLowerCase("fa")
        .includes(value),
    );
  }, [candidates, search, searchCandidates]);

  async function assignTeacher() {
    if (!teacherId || pending) return;
    const replacing = Boolean(assignment);
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch(
        "/api/lms/admin/assignments/course-teacher",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ courseId, teacherId }),
        },
      );
      const body = await response.json();
      if (!response.ok || !body.success) {
        throw new Error(body.error?.message ?? "ثبت استاد دوره انجام نشد.");
      }
      setAssignment(body.assignment);
      setMessage({
        kind: "success",
        text: replacing
          ? "مسئول پاسخ‌گویی به منتورها جایگزین شد."
          : "مسئول پاسخ‌گویی به منتورها ثبت شد.",
      });
    } catch (error) {
      setMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "خطای نامشخص",
      });
    } finally {
      setPending(false);
    }
  }

  async function removeTeacher() {
    if (
      !assignment ||
      pending ||
      !window.confirm(
        "استاد از این دوره حذف شود؟ گفتگوهای قبلی حفظ می‌شوند اما دیگر در دسترس طرفین نخواهند بود.",
      )
    ) {
      return;
    }

    setPending(true);
    setMessage(null);
    try {
      const response = await fetch(
        `/api/lms/admin/assignments/course-teacher?courseId=${encodeURIComponent(courseId)}`,
        { method: "DELETE" },
      );
      const body = await response.json();
      if (!response.ok || !body.success) {
        throw new Error(body.error?.message ?? "حذف استاد دوره انجام نشد.");
      }
      setAssignment(null);
      setTeacherId("");
      setMessage({ kind: "success", text: "مسئول پاسخ‌گویی به منتورها حذف شد." });
    } catch (error) {
      setMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "خطای نامشخص",
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="rounded-xl border p-6">
      <div>
        <h2 className="text-lg font-bold">مسئول پاسخ‌گویی به منتورها</h2>
        <p className="mt-1 text-sm leading-7 text-muted-foreground">
          این استاد می‌تواند پیام‌های منتورهای همین دوره را ببیند. تخصیص استاد
          به فصل‌ها مستقل و بدون تغییر باقی می‌ماند.
        </p>
      </div>

      <div className="mt-4 rounded-lg bg-muted/40 p-4 text-sm">
        {assignment ? (
          <>
            <p className="font-semibold">{displayName(assignment)}</p>
            <p className="mt-1 text-muted-foreground" dir="ltr">
              {assignment.phone}
            </p>
          </>
        ) : (
          <p className="text-muted-foreground">
            هنوز استاد ارتباطی برای این دوره انتخاب نشده است.
          </p>
        )}
      </div>

      <div className="mt-5 flex flex-col gap-3">
        <label className="text-sm font-medium" htmlFor="teacher-search">
          جستجوی کاربر
        </label>
        <input
          id="teacher-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="نام یا شماره موبایل"
          className="rounded-lg border bg-background px-3 py-2 text-sm"
        />

        <label className="text-sm font-medium" htmlFor="course-teacher">
          انتخاب استاد
        </label>
        <select
          id="course-teacher"
          value={teacherId}
          onChange={(event) => setTeacherId(event.target.value)}
          className="rounded-lg border bg-background px-3 py-2 text-sm"
        >
          <option value="">انتخاب کاربر...</option>
          {visibleCandidates.map((candidate) => (
            <option key={candidate.id} value={candidate.id}>
              {displayName(candidate)} — {candidate.phone} —{" "}
              {roleLabel[candidate.role] ?? candidate.role}
            </option>
          ))}
        </select>
        <p className="text-xs leading-6 text-muted-foreground">
          کاربر عادی هنگام تخصیص به نقش استاد ارتقا می‌یابد. کاربران دارای نقش
          منتور برای جلوگیری از حذف دسترسی منتورینگ در این فهرست نمایش داده
          نمی‌شوند.
        </p>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={() => void assignTeacher()}
            disabled={!teacherId || pending}
          >
            {pending
              ? "در حال ذخیره..."
              : assignment
                ? "جایگزینی استاد"
                : "تخصیص استاد"}
          </Button>
          {assignment && (
            <Button
              type="button"
              variant="destructive"
              onClick={() => void removeTeacher()}
              disabled={pending}
            >
              حذف تخصیص
            </Button>
          )}
        </div>

        {message && (
          <p
            role="status"
            className={
              message.kind === "success" ? "text-green-700" : "text-destructive"
            }
          >
            {message.text}
          </p>
        )}
      </div>
    </section>
  );
}
