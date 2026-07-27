import { assertTeacherForChapter } from "@/utils/lmsRbac";
import { getLessons } from "@/data-layer/lms/lessons/getLessons";
import { getTasksForChapter } from "@/data-layer/lms/tasks/getTasksForChapter";
import { getSubmissionsForTask } from "@/data-layer/lms/tasks/getSubmissions";
import { GradeSubmissionForm } from "@/features/lms/tasks/GradeSubmissionForm";
import { TaskFileManager } from "@/features/lms/tasks/TaskFileManager";
import { getTaskFiles } from "@/data-layer/lms/tasks/getTaskFiles";
import { getSubmissionRevisions } from "@/data-layer/lms/tasks/getSubmissionRevisions";
import { db } from "@/utils/db";
import { redirect } from "next/navigation";
import { getSession } from "@/data-layer/user/getSession";
import { Paperclip, BookOpen, ClipboardList, Plus, Edit2, BarChart2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

function protectedFileHref(url: string): string {
  return `/api/lms/files/${url.replace("/lms/files/", "")}`;
}
export const metadata: Metadata = { title: "فرتاک | فصل" };

export default async function TeacherChapterPage({
  params,
}: {
  params: Promise<{ chapterId: string }>;
}) {
  const { chapterId } = await params;

  const session = await getSession();
  if (!session) redirect("/login");

  try {
    await assertTeacherForChapter(chapterId);
  } catch {
    redirect("/lms/teacher");
  }

  const chapterRow = await db.query(
    `SELECT c.id, c.course_id, c.title, c.description, lc.title AS course_title
       FROM lms_chapters c
       JOIN lms_courses lc ON lc.id = c.course_id
      WHERE c.id = $1`,
    [chapterId]
  );
  const chapter = chapterRow.rows[0];
  if (!chapter) redirect("/lms/teacher");

  const [lessonsResult, filesResult, tasks] = await Promise.all([
    getLessons(chapterId),
    db.query(
      `SELECT id, name, url, size_bytes FROM lms_chapter_files WHERE chapter_id = $1 ORDER BY uploaded_at DESC`,
      [chapterId]
    ),
    getTasksForChapter(chapterId),
  ]);

  const lessons = lessonsResult.lessons;
  const files   = filesResult.rows;

  const taskSubmissions = await Promise.all(
    tasks.map(async (t) => ({
      taskId: t.id,
      subs: await getSubmissionsForTask(t.id),
      files: await getTaskFiles(t.id),
    }))
  );
  const subsMap = Object.fromEntries(taskSubmissions.map((ts) => [ts.taskId, ts.subs]));
  const taskFilesMap = Object.fromEntries(taskSubmissions.map((ts) => [ts.taskId, ts.files]));
  const revisionEntries = await Promise.all(
    taskSubmissions.flatMap((task) =>
      task.subs.map(async (submission) => [
        submission.id,
        await getSubmissionRevisions(submission.id),
      ] as const),
    ),
  );
  const revisionsMap = Object.fromEntries(revisionEntries);

  const pendingCount = tasks.reduce(
    (n, t) => n + (subsMap[t.id] ?? []).filter((s) => ["submitted", "reviewing"].includes(s.status)).length,
    0
  );

  return (
    <div className="flex flex-col gap-8 max-w-3xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground mb-1">{chapter.course_title}</p>
          <h1 className="text-2xl font-bold">{chapter.title}</h1>
          {chapter.description && (
            <p className="text-muted-foreground mt-2">{chapter.description}</p>
          )}
        </div>
        <Link href={`/lms/teacher/chapters/${chapterId}/gradebook`}>
          <Button variant="outline" size="sm">
            <BarChart2 className="w-4 h-4 me-1" />
            کارنامه
          </Button>
        </Link>
      </div>

      {/* Lessons */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <BookOpen className="w-4 h-4" /> درس‌ها ({lessons.length})
          </h2>
          <Link href={`/lms/teacher/chapters/${chapterId}/lessons/new`}>
            <Button size="sm" variant="outline">
              <Plus className="w-3.5 h-3.5 me-1" />
              درس جدید
            </Button>
          </Link>
        </div>
        {lessons.length === 0 ? (
          <p className="text-sm text-muted-foreground">هنوز درسی اضافه نشده</p>
        ) : (
          <ol className="border rounded-xl divide-y">
            {lessons.map((l, i) => (
              <li key={l.id} className="px-4 py-3 text-sm flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-muted-foreground w-5 shrink-0">{i + 1}</span>
                  <span className="font-medium truncate">{l.title}</span>
                  {l.duration_min && (
                    <span className="text-xs text-muted-foreground shrink-0">{l.duration_min} دقیقه</span>
                  )}
                </div>
                <Link href={`/lms/teacher/chapters/${chapterId}/lessons/${l.id}/edit`}>
                  <Button size="sm" variant="ghost">
                    <Edit2 className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Files */}
      {files.length > 0 && (
        <section>
          <h2 className="text-base font-semibold flex items-center gap-2 mb-3">
            <Paperclip className="w-4 h-4" /> فایل‌های آموزشی ({files.length})
          </h2>
          <ul className="border rounded-xl divide-y">
            {files.map((f: { id: string; name: string; url: string; size_bytes: number | null }) => (
              <li key={f.id} className="px-4 py-3 text-sm flex items-center justify-between">
                <a href={protectedFileHref(f.url)} target="_blank" rel="noreferrer" className="hover:underline text-primary">
                  {f.name}
                </a>
                {f.size_bytes && (
                  <span className="text-xs text-muted-foreground">
                    {(f.size_bytes / 1024).toFixed(0)} KB
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Tasks + Submissions */}
      {tasks.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <ClipboardList className="w-4 h-4" />
            تکالیف ({tasks.length})
            {pendingCount > 0 && (
              <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full">
                {pendingCount} در انتظار
              </span>
            )}
          </h2>
          {tasks.map((t) => {
            const subs    = subsMap[t.id] ?? [];
            const pending = subs.filter((s) => ["submitted", "reviewing"].includes(s.status)).length;
            return (
              <div key={t.id} className="border rounded-xl overflow-hidden">
                <div className="px-4 py-3 bg-muted/30 border-b flex items-center justify-between">
                  <div>
                    <p className="font-medium">{t.title}</p>
                    {t.description && (
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{t.description}</p>
                    )}
                    {t.due_date && (
                      <p className="text-xs text-muted-foreground">
                        مهلت: {new Date(t.due_date).toLocaleDateString("fa-IR")}
                      </p>
                    )}
                  </div>
                  <div className="text-left shrink-0">
                    <p className="text-sm font-semibold">{subs.length}</p>
                    <p className="text-xs text-muted-foreground">ارسال</p>
                    {pending > 0 && (
                      <p className="text-xs text-yellow-600 font-medium">{pending} در انتظار</p>
                    )}
                  </div>
                </div>
                <div className="p-4 border-b">
                  <TaskFileManager
                    taskId={t.id}
                    initialFiles={taskFilesMap[t.id] ?? []}
                  />
                </div>
                {subs.length > 0 ? (
                  <div className="p-4 flex flex-col gap-3">
                    {subs.map((sub) => (
                      <GradeSubmissionForm
                        key={sub.id}
                        submission={sub}
                        maxScore={t.max_score}
                        revisions={revisionsMap[sub.id] ?? []}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground px-4 py-3">هنوز پاسخی ارسال نشده</p>
                )}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
