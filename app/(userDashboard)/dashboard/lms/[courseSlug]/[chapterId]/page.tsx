import { getLmsCourse } from "@/data-layer/lms/courses/getLmsCourse";
import { getLessons } from "@/data-layer/lms/lessons/getLessons";
import { getLmsProgress } from "@/data-layer/lms/user/getLmsProgress";
import { getTasksForChapter } from "@/data-layer/lms/tasks/getTasksForChapter";
import { getStudentSubmission } from "@/data-layer/lms/tasks/getSubmissions";
import { assertLmsAccess } from "@/utils/lmsRbac";
import { LessonCompleteButton } from "@/features/lms/student/LessonCompleteButton";
import { TaskSubmitForm } from "@/features/lms/tasks/TaskSubmitForm";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/data-layer/user/getSession";
import { db } from "@/utils/db";
import Link from "next/link";
import { ChevronLeft, Paperclip, Clock, ClipboardList } from "lucide-react";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | فصل" };

export default async function LmsChapterPage({
  params,
}: {
  params: Promise<{ courseSlug: string; chapterId: string }>;
}) {
  const { courseSlug, chapterId } = await params;

  const session = await getSession();
  if (!session) redirect("/login");

  const { course } = await getLmsCourse(courseSlug);
  if (!course) notFound();

  try {
    await assertLmsAccess(course.id);
  } catch {
    redirect("/dashboard/lms");
  }

  const chapterRow = await db.query(
    `SELECT id, title, description FROM lms_chapters WHERE id = $1 AND course_id = $2`,
    [chapterId, course.id]
  );
  const chapter = chapterRow.rows[0];
  if (!chapter) notFound();

  const [lessonsResult, completedSet, filesResult, tasks] = await Promise.all([
    getLessons(chapterId),
    getLmsProgress(course.id),
    db.query<{ id: string; name: string; url: string; size_bytes: number | null }>(
      `SELECT id, name, url, size_bytes FROM lms_chapter_files WHERE chapter_id = $1 ORDER BY uploaded_at`,
      [chapterId]
    ),
    getTasksForChapter(chapterId),
  ]);

  const lessons = lessonsResult.lessons;
  const files   = filesResult.rows;

  // Load student's own submission for each task
  const submissionsMap = Object.fromEntries(
    await Promise.all(
      tasks.map(async (t) => [t.id, await getStudentSubmission(t.id, session.user_id)])
    )
  );

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground flex-wrap">
        <Link href="/dashboard/lms" className="hover:text-foreground transition-colors">
          دوره‌های LMS
        </Link>
        <ChevronLeft className="w-4 h-4 shrink-0" />
        <Link href={`/dashboard/lms/${courseSlug}`} className="hover:text-foreground transition-colors">
          {course.title}
        </Link>
        <ChevronLeft className="w-4 h-4 shrink-0" />
        <span className="text-foreground font-medium">{chapter.title}</span>
      </div>

      {/* Chapter header */}
      <div>
        <h1 className="text-2xl font-bold">{chapter.title}</h1>
        {chapter.description && (
          <p className="text-muted-foreground mt-2 leading-relaxed">{chapter.description}</p>
        )}
      </div>

      {/* Lessons */}
      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">درس‌ها ({lessons.length})</h2>
        {lessons.length === 0 ? (
          <p className="text-sm text-muted-foreground">درسی برای این فصل هنوز اضافه نشده</p>
        ) : (
          <ol className="border rounded-xl divide-y">
            {lessons.map((l, i) => (
              <li key={l.id} className="px-4 py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-muted-foreground text-sm w-5 shrink-0">{i + 1}</span>
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{l.title}</p>
                    {l.content && (
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                        {l.content}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {l.duration_min && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="w-3.5 h-3.5" />
                      {l.duration_min} دقیقه
                    </span>
                  )}
                  <LessonCompleteButton
                    lessonId={l.id}
                    initiallyCompleted={completedSet.has(l.id)}
                  />
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Downloadable files */}
      {files.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Paperclip className="w-4 h-4" />
            فایل‌های آموزشی ({files.length})
          </h2>
          <ul className="border rounded-xl divide-y">
            {files.map((f) => (
              <li key={f.id} className="px-4 py-3 flex items-center justify-between text-sm">
                <a
                  href={`/api/lms/files/${f.url.replace("/lms/files/", "")}`}
                  className="hover:underline text-primary"
                  download
                >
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

      {/* Tasks */}
      {tasks.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <ClipboardList className="w-4 h-4" />
            تکالیف ({tasks.length})
          </h2>
          {tasks.map((t) => (
            <div key={t.id} className="border rounded-xl overflow-hidden">
              <div className="px-4 py-3 bg-muted/30 border-b">
                <p className="font-medium">{t.title}</p>
                {t.description && (
                  <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{t.description}</p>
                )}
                <div className="flex gap-4 mt-1 text-xs text-muted-foreground">
                  {t.due_date && <span>مهلت: {new Date(t.due_date).toLocaleDateString("fa-IR")}</span>}
                  <span>نمره کامل: {t.max_score}</span>
                </div>
              </div>
              <div className="p-4">
                <TaskSubmitForm
                  taskId={t.id}
                  maxScore={t.max_score}
                  existingSubmission={submissionsMap[t.id] ?? null}
                />
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
