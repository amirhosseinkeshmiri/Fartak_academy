import { getTasksForChapter } from "@/data-layer/lms/tasks/getTasksForChapter";
import { db } from "@/utils/db";
import { Button } from "@/components/ui/button";
import { DeleteTaskButton } from "@/features/lms/tasks/DeleteTaskButton";
import Link from "next/link";
import { Plus, Edit2 } from "lucide-react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | تکالیف فصل" };

export default async function AdminChapterTasksPage({
  params,
}: {
  params: Promise<{ id: string; chapterId: string }>;
}) {
  const { id: courseId, chapterId } = await params;

  const [chapterRow, tasks] = await Promise.all([
    db.query(
      `SELECT ch.id, ch.title, lc.title AS course_title
         FROM lms_chapters ch
         JOIN lms_courses  lc ON lc.id = ch.course_id
        WHERE ch.id = $1 AND ch.course_id = $2`,
      [chapterId, courseId]
    ),
    getTasksForChapter(chapterId),
  ]);
  const chapter = chapterRow.rows[0];
  if (!chapter) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">تکالیف</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {chapter.title} — {chapter.course_title}
          </p>
        </div>
        <Link href={`/admin/lms/courses/${courseId}/chapters/${chapterId}/tasks/new`}>
          <Button>
            <Plus className="w-4 h-4 me-1" />
            تکلیف جدید
          </Button>
        </Link>
      </div>

      {tasks.length === 0 ? (
        <p className="text-muted-foreground text-sm">هنوز تکلیفی ایجاد نشده</p>
      ) : (
        <div className="border rounded-xl divide-y">
          {tasks.map((t) => (
            <div key={t.id} className="px-4 py-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-medium">{t.title}</p>
                {t.due_date && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    مهلت: {new Date(t.due_date).toLocaleDateString("fa-IR")}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  {t.submission_count} پاسخ — نمره کامل: {t.max_score}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <Link href={`/admin/lms/courses/${courseId}/chapters/${chapterId}/tasks/${t.id}/submissions`}>
                  <Button size="sm" variant="outline">پاسخ‌ها ({t.submission_count})</Button>
                </Link>
                <Link href={`/admin/lms/courses/${courseId}/chapters/${chapterId}/tasks/${t.id}/edit`}>
                  <Button size="sm" variant="outline">
                    <Edit2 className="w-3.5 h-3.5" />
                  </Button>
                </Link>
                <DeleteTaskButton taskId={t.id} />
              </div>
            </div>
          ))}
        </div>
      )}

      <Link href={`/admin/lms/courses/${courseId}/chapters`} className="text-sm text-primary hover:underline">
        ← بازگشت به فصل‌ها
      </Link>
    </div>
  );
}
