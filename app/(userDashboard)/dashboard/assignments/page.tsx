import Link from "next/link";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { getStudentAssignments } from "@/data-layer/lms/student/getStudentAssignments";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | تکالیف من" };

const labels: Record<string, string> = {
  returned: "نیازمند اصلاح",
  submitted: "ارسال‌شده",
  reviewing: "در حال بررسی",
  graded: "ارزیابی‌شده",
};

export default async function StudentAssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const requested = Number.parseInt((await searchParams).page ?? "1", 10);
  const page = Number.isFinite(requested) ? Math.max(1, requested) : 1;
  const rows = await getStudentAssignments(page, 21);
  const hasNext = rows.length > 20;
  const assignments = rows.slice(0, 20);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header>
        <h1 className="text-2xl font-bold">تکالیف من</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          تکالیف توانا و اقدام بعدی شما
        </p>
      </header>
      {assignments.length === 0 ? (
        <div className="rounded-xl border p-10 text-center text-sm text-muted-foreground">
          هنوز تکلیفی برای توانای شما ثبت نشده است.
        </div>
      ) : (
        <div className="space-y-3">
          {assignments.map((item) => (
            <article key={item.task_id} className="rounded-xl border p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-semibold">{item.task_title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {item.course_title} · {item.chapter_title}
                  </p>
                </div>
                <span className="rounded-full bg-muted px-2.5 py-1 text-xs">
                  {item.status
                    ? (labels[item.status] ?? item.status)
                    : "نیازمند اقدام"}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span>
                  مهلت:{" "}
                  {item.due_date
                    ? new Date(item.due_date).toLocaleDateString("fa-IR")
                    : "بدون مهلت"}
                </span>
                {item.is_late && (
                  <span className="text-destructive">با تأخیر</span>
                )}
                {item.latest_revision_number && (
                  <span>
                    نسخه {item.latest_revision_number.toLocaleString("fa-IR")}
                  </span>
                )}
                {item.status === "graded" && (
                  <span>
                    نمره: {item.score ?? "—"} از {item.max_score}
                  </span>
                )}
              </div>
              <Button asChild size="sm" variant="outline" className="mt-4">
                <Link
                  href={`/dashboard/lms/${item.course_slug}/${item.chapter_id}#tasks`}
                >
                  مشاهده تکلیف
                </Link>
              </Button>
            </article>
          ))}
          <nav
            aria-label="صفحه‌بندی تکالیف"
            className="flex justify-between pt-2"
          >
            {page > 1 ? (
              <Button asChild variant="outline">
                <Link href={`/dashboard/assignments?page=${page - 1}`}>
                  صفحه قبل
                </Link>
              </Button>
            ) : (
              <span />
            )}
            {hasNext && (
              <Button asChild variant="outline">
                <Link href={`/dashboard/assignments?page=${page + 1}`}>
                  صفحه بعد
                </Link>
              </Button>
            )}
          </nav>
        </div>
      )}
    </div>
  );
}
