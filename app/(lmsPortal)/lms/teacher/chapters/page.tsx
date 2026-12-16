import { getTeacherChapters } from "@/data-layer/lms/rbac/getTeacherChapters";
import { requireTeacher } from "@/utils/authGuard";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BarChart2 } from "lucide-react";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | فصل‌های من" };

export default async function TeacherChaptersPage() {
  await requireTeacher();
  const { chapters } = await getTeacherChapters();

  const byCourse = chapters.reduce<Record<string, typeof chapters>>((acc, ch) => {
    if (!acc[ch.course_slug]) acc[ch.course_slug] = [];
    acc[ch.course_slug].push(ch);
    return acc;
  }, {});

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">فصل‌های من ({chapters.length})</h1>

      {chapters.length === 0 ? (
        <p className="text-muted-foreground">هنوز فصلی تخصیص نیافته</p>
      ) : (
        Object.entries(byCourse).map(([courseSlug, courseChapters]) => (
          <div key={courseSlug} className="border rounded-xl overflow-hidden">
            <div className="bg-muted px-4 py-2.5 font-medium text-sm">
              {courseChapters[0].course_title}
            </div>
            <div className="divide-y">
              {courseChapters.map((ch) => (
                <article key={ch.id} className="px-4 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-medium text-sm">
                      فصل {(ch.order_index + 1).toLocaleString("fa-IR")}: {ch.title}
                    </p>
                    {ch.description && (
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{ch.description}</p>
                    )}
                    <p className="mt-2 text-xs text-muted-foreground">
                      {ch.lesson_count.toLocaleString("fa-IR")} درس ·{" "}
                      {ch.task_count.toLocaleString("fa-IR")} تکلیف ·{" "}
                      {ch.student_count.toLocaleString("fa-IR")} دانشجو ·{" "}
                      {ch.pending_submission_count.toLocaleString("fa-IR")} نیازمند بررسی
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Link href={`/lms/teacher/chapters/${ch.id}/gradebook`}>
                      <Button size="sm" variant="ghost" title="کارنامه">
                        <BarChart2 className="w-4 h-4" />
                      </Button>
                    </Link>
                    <Link href={`/lms/teacher/chapters/${ch.id}`}>
                      <Button size="sm" variant="outline">مشاهده</Button>
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
