import { getTeacherGradebook } from "@/data-layer/lms/teacher/getTeacherGradebook";
import { db } from "@/utils/db";
import { requireTeacher } from "@/utils/authGuard";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | کارنامه فصل" };

const STATUS_BADGE: Record<string, string> = {
  submitted:  "bg-blue-100 text-blue-700",
  reviewing:  "bg-yellow-100 text-yellow-700",
  graded:     "bg-green-100 text-green-700",
  returned:   "bg-red-100 text-red-700",
};

export default async function TeacherChapterGradebookPage({
  params,
}: { params: Promise<{ chapterId: string }> }) {
  await requireTeacher();
  const { chapterId } = await params;

  let gradebook;
  try {
    gradebook = await getTeacherGradebook(chapterId);
  } catch {
    redirect("/lms/teacher");
  }

  const chapterRow = await db.query<{ title: string; course_id: string }>(
    `SELECT title, course_id FROM lms_chapters WHERE id = $1`,
    [chapterId]
  );
  const chapter = chapterRow.rows[0];

  const { tasks, students } = gradebook;

  const graded  = students.reduce((n, s) => n + tasks.filter((t) => s.scores[t.id]?.status === "graded").length, 0);
  const total   = students.length * tasks.length;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">کارنامه فصل</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {chapter?.title} — {students.length} دانشجو / {tasks.length} تکلیف
        </p>
        {total > 0 && (
          <p className="text-xs text-muted-foreground mt-0.5">
            {graded} از {total} نمره‌گذاری‌شده ({Math.round((graded / total) * 100)}٪)
          </p>
        )}
      </div>

      {tasks.length === 0 && (
        <p className="text-muted-foreground">هنوز تکلیفی برای این فصل ثبت نشده</p>
      )}
      {students.length === 0 && (
        <p className="text-muted-foreground">هنوز دانشجویی در این دوره ثبت‌نام نکرده</p>
      )}

      {tasks.length > 0 && students.length > 0 && (
        <div
          className="overflow-x-auto rounded-xl border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          role="region"
          aria-label="کارنامه فصل"
          tabIndex={0}
        >
          <table className="w-full text-sm">
            <caption className="sr-only">
              وضعیت، آخرین نسخه، نمره و بازخورد تکالیف دانشجویان این فصل
            </caption>
            <thead className="bg-muted text-muted-foreground">
              <tr>
                <th className="p-3 text-right sticky right-0 bg-muted">دانشجو</th>
                {tasks.map((t) => (
                  <th key={t.id} className="p-3 text-center min-w-28">
                    <span className="block truncate max-w-24 mx-auto" title={t.title}>{t.title}</span>
                    <span className="text-xs font-normal">/{t.max_score}</span>
                  </th>
                ))}
                <th className="p-3 text-center">میانگین</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => {
                const scores = tasks.map((t) => s.scores[t.id]?.score);
                const gradedScores = scores.filter((sc) => sc != null) as number[];
                const avg = gradedScores.length > 0
                  ? Math.round(gradedScores.reduce((a, b) => a + b, 0) / gradedScores.length)
                  : null;

                return (
                  <tr key={s.student_id} className="border-t hover:bg-muted/20">
                    <td className="p-3 sticky right-0 bg-background">
                      <p className="font-medium">{s.student_name}</p>
                      <p className="text-xs text-muted-foreground">{s.student_phone}</p>
                    </td>
                    {tasks.map((t) => {
                      const sc = s.scores[t.id];
                      return (
                        <td key={t.id} className="p-3 text-center">
                          {sc?.status == null ? (
                            <span className="text-muted-foreground text-xs">—</span>
                          ) : sc.status === "graded" ? (
                            <div>
                              <span className="font-bold text-green-700 dark:text-green-400">
                                {sc.score ?? "?"}
                              </span>
                              <p className="text-[11px] text-muted-foreground">
                                نسخه {sc.latest_revision_number ?? 1}
                                {sc.has_feedback ? " · دارای بازخورد" : ""}
                              </p>
                            </div>
                          ) : (
                            <div>
                              <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_BADGE[sc.status] ?? ""}`}>
                                {sc.status === "submitted" ? "ارسال‌شده" :
                                 sc.status === "reviewing" ? "بررسی" : "برگشتی"}
                              </span>
                              <p className="mt-1 text-[11px] text-muted-foreground">
                                نسخه {sc.latest_revision_number ?? 1}
                                {sc.has_feedback ? " · دارای بازخورد" : ""}
                              </p>
                            </div>
                          )}
                        </td>
                      );
                    })}
                    <td className="p-3 text-center font-semibold">
                      {avg != null ? avg : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Link href={`/lms/teacher/chapters/${chapterId}`} className="text-sm text-primary hover:underline">
        ← بازگشت به فصل
      </Link>
    </div>
  );
}
