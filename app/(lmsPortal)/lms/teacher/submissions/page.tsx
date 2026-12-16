import {
  getTeacherSubmissions,
  teacherSubmissionAsCurrent,
  type TeacherSubmissionStatus,
} from "@/data-layer/lms/teacher/getPendingSubmissions";
import { requireTeacher } from "@/utils/authGuard";
import { GradeSubmissionForm } from "@/features/lms/tasks/GradeSubmissionForm";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | بررسی تکالیف" };

const FILTERS: Array<{ value: TeacherSubmissionStatus | "all"; label: string }> = [
  { value: "all", label: "همه" },
  { value: "submitted", label: "نیازمند بررسی" },
  { value: "reviewing", label: "در حال بررسی" },
  { value: "returned", label: "بازگشت برای اصلاح" },
  { value: "graded", label: "ارزیابی‌شده" },
];

export default async function TeacherSubmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  await requireTeacher();
  const query = await searchParams;
  const selected = FILTERS.some(
    (filter) => filter.value !== "all" && filter.value === query.status,
  )
    ? (query.status as TeacherSubmissionStatus)
    : undefined;
  const requestedPage = Number(query.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0
    ? requestedPage
    : 1;
  const submissions = await getTeacherSubmissions({
    status: selected,
    page,
    pageSize: 20,
  });

  const pageHref = (targetPage: number) => {
    const params = new URLSearchParams();
    if (selected) params.set("status", selected);
    params.set("page", String(targetPage));
    return `/lms/teacher/submissions?${params}`;
  };

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">بررسی تکالیف</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          فقط ارسال‌های فصل‌هایی که به شما تخصیص یافته‌اند نمایش داده می‌شوند.
        </p>
      </div>

      <nav
        aria-label="فیلتر وضعیت تکالیف"
        className="flex max-w-full gap-2 overflow-x-auto pb-1"
      >
        {FILTERS.map((filter) => (
          <Button
            key={filter.value}
            asChild
            size="sm"
            variant={
              (filter.value === "all" && !selected) ||
              filter.value === selected
                ? "default"
                : "outline"
            }
          >
            <Link
              href={
                filter.value === "all"
                  ? "/lms/teacher/submissions"
                  : `/lms/teacher/submissions?status=${filter.value}`
              }
            >
              {filter.label}
            </Link>
          </Button>
        ))}
      </nav>

      {submissions.items.length === 0 ? (
        <div className="rounded-xl border p-10 text-center text-muted-foreground">
          ارسالی با این وضعیت وجود ندارد.
        </div>
      ) : (
        <div className="space-y-4">
          {submissions.items.map((submission) => (
            <article key={submission.submission_id} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
                <span>
                  {submission.course_title} / {submission.chapter_title} /{" "}
                  {submission.task_title}
                </span>
                <span>
                  نسخه{" "}
                  {(submission.latest_revision_number ?? 1).toLocaleString("fa-IR")}
                  {" — "}
                  {submission.is_late ? "با تأخیر" : "در مهلت"}
                </span>
              </div>
              <GradeSubmissionForm
                submission={teacherSubmissionAsCurrent(submission)}
                maxScore={submission.max_score}
              />
            </article>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between">
        {page === 1 ? (
          <Button variant="outline" disabled>صفحه قبل</Button>
        ) : (
          <Button asChild variant="outline">
            <Link href={pageHref(page - 1)}>صفحه قبل</Link>
          </Button>
        )}
        <span className="text-sm text-muted-foreground">
          صفحه {page.toLocaleString("fa-IR")}
        </span>
        {submissions.hasNext ? (
          <Button asChild variant="outline">
            <Link href={pageHref(page + 1)}>صفحه بعد</Link>
          </Button>
        ) : (
          <Button variant="outline" disabled>صفحه بعد</Button>
        )}
      </div>
    </div>
  );
}
