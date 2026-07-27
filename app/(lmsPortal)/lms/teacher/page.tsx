import { getTeacherChapters } from "@/data-layer/lms/rbac/getTeacherChapters";
import { getTeacherStats } from "@/data-layer/lms/teacher/getTeacherStats";
import { getPendingSubmissions } from "@/data-layer/lms/teacher/getPendingSubmissions";
import { BookOpen, Layers, ClipboardList, CheckCircle, AlertCircle, BarChart2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { redirect } from "next/navigation";
import { getSession } from "@/data-layer/user/getSession";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | پنل استاد" };

export default async function TeacherDashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "teacher" && session.role !== "admin") redirect("/dashboard");

  const [{ chapters }, stats, pendingSubs] = await Promise.all([
    getTeacherChapters(),
    getTeacherStats(),
    getPendingSubmissions(),
  ]);

  const byCourse = chapters.reduce<Record<string, typeof chapters>>((acc, ch) => {
    const key = ch.course_slug;
    if (!acc[key]) acc[key] = [];
    acc[key].push(ch);
    return acc;
  }, {});

  const recentPending = pendingSubs.slice(0, 5);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold">داشبورد استاد</h1>
        {stats.pending_count > 0 && (
          <div className="mt-3 flex items-center gap-2 text-sm bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg px-4 py-2.5 text-yellow-800 dark:text-yellow-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              <strong>{stats.pending_count}</strong> تکلیف در انتظار بررسی دارید.{" "}
              <Link href="/lms/teacher/submissions" className="underline">مشاهده همه</Link>
            </span>
          </div>
        )}
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {[
          { label: "فصل‌های من",    value: stats.chapter_count,    icon: Layers },
          { label: "دوره‌های من",    value: stats.course_count,     icon: BookOpen },
          { label: "درس‌ها",        value: stats.lesson_count,     icon: BookOpen },
          { label: "تکالیف",        value: stats.task_count,       icon: ClipboardList },
          { label: "بازگشت برای اصلاح", value: stats.returned_count, icon: ClipboardList },
          { label: "نمره‌گذاری‌شده", value: stats.graded_count,    icon: CheckCircle },
          {
            label: "میانگین نمرات",
            value: stats.avg_score != null ? `${stats.avg_score}` : "—",
            icon: BarChart2,
          },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="border rounded-xl p-4 flex items-center gap-3">
            <Icon className="w-7 h-7 text-primary/60 shrink-0" />
            <div>
              <p className="text-xl font-bold">{value}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Pending submissions preview */}
      {recentPending.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-yellow-500" />
              تکالیف در انتظار ({stats.pending_count})
            </h2>
            <Link href="/lms/teacher/submissions">
              <Button variant="outline" size="sm">همه</Button>
            </Link>
          </div>
          <div className="border rounded-xl divide-y">
            {recentPending.map((s) => (
              <div key={s.submission_id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">{s.student_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {s.task_title} — {s.chapter_title}
                  </p>
                </div>
                <Link href={`/lms/teacher/chapters/${s.chapter_id}`}>
                  <Button size="sm" variant="outline">بررسی</Button>
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Chapter list */}
      {chapters.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">فصل‌های من</h2>
            <Link href="/lms/teacher/chapters">
              <Button variant="outline" size="sm">همه</Button>
            </Link>
          </div>
          {Object.entries(byCourse).map(([courseSlug, courseChapters]) => (
            <div key={courseSlug} className="border rounded-xl overflow-hidden">
              <div className="bg-muted px-4 py-2.5">
                <span className="font-medium text-sm">{courseChapters[0].course_title}</span>
              </div>
              <div className="divide-y">
                {courseChapters.map((ch) => (
                  <div key={ch.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{ch.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {ch.pending_submission_count.toLocaleString("fa-IR")} نیازمند بررسی
                      </p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <Link href={`/lms/teacher/chapters/${ch.id}/gradebook`}>
                        <Button size="sm" variant="ghost"><BarChart2 className="w-4 h-4" /></Button>
                      </Link>
                      <Link href={`/lms/teacher/chapters/${ch.id}`}>
                        <Button size="sm" variant="outline">مشاهده</Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {chapters.length === 0 && (
        <div className="border rounded-xl p-10 text-center text-muted-foreground">
          هنوز هیچ فصلی به شما تخصیص داده نشده
        </div>
      )}
    </div>
  );
}
