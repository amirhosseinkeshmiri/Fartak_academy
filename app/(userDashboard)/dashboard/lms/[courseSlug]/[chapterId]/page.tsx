import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Download,
  FileText,
  MessageCircle,
  Sparkles,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { db } from "@/utils/db";
import { assertStudentChapterAccess } from "@/utils/lmsRbac";
import { getSession } from "@/data-layer/user/getSession";
import { getLmsCourse } from "@/data-layer/lms/courses/getLmsCourse";
import { getLessons } from "@/data-layer/lms/lessons/getLessons";
import { getLmsProgress } from "@/data-layer/lms/user/getLmsProgress";
import { getTasksForChapter } from "@/data-layer/lms/tasks/getTasksForChapter";
import {
  getStudentSubmission,
  type LmsSubmission,
} from "@/data-layer/lms/tasks/getSubmissions";
import { getStudentCourseWorkspace } from "@/data-layer/lms/student/getStudentCourseWorkspace";
import { getTaskFiles } from "@/data-layer/lms/tasks/getTaskFiles";
import { getSubmissionRevisions } from "@/data-layer/lms/tasks/getSubmissionRevisions";
import { LessonCompleteButton } from "@/features/lms/student/LessonCompleteButton";
import { TaskSubmitForm } from "@/features/lms/tasks/TaskSubmitForm";
import {
  CompletionState,
  LearnerPanel,
  LearnerStat,
} from "@/features/lms/student/LearnerWorkspaceUI";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | فصل" };

const SUBMISSION_LABELS: Record<string, string> = {
  submitted: "ارسال‌شده",
  reviewing: "در حال بررسی",
  graded: "نمره‌گذاری‌شده",
  returned: "نیازمند اصلاح",
};

function formatFileSize(size: number | null): string {
  if (!size) return "—";
  if (size < 1024 * 1024) return `${Math.ceil(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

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
    await assertStudentChapterAccess(course.id, chapterId);
  } catch {
    redirect("/dashboard/lms");
  }

  const workspace = await getStudentCourseWorkspace(course.id, session.user_id);
  const chapterIndex = workspace.chapters.findIndex(
    (item) => item.id === chapterId,
  );
  const chapter = workspace.chapters[chapterIndex];
  if (!chapter) notFound();

  const [lessonsResult, completedSet, filesResult, tasks] = await Promise.all([
    getLessons(chapterId),
    getLmsProgress(course.id),
    db.query<{
      id: string;
      name: string;
      url: string;
      size_bytes: number | null;
    }>(
      `SELECT id, name, url, size_bytes
         FROM lms_chapter_files
        WHERE chapter_id = $1
        ORDER BY uploaded_at`,
      [chapterId],
    ),
    getTasksForChapter(chapterId),
  ]);
  const lessons = lessonsResult.lessons;
  const files = filesResult.rows;
  const submissionsMap: Record<string, LmsSubmission | null> =
    Object.fromEntries(
      await Promise.all(
        tasks.map(async (task) => [
          task.id,
          await getStudentSubmission(task.id, session.user_id),
        ]),
      ),
    );
  const taskFilesMap = Object.fromEntries(
    await Promise.all(
      tasks.map(async (task) => [task.id, await getTaskFiles(task.id)]),
    ),
  );
  const revisionsMap = Object.fromEntries(
    await Promise.all(
      tasks.map(async (task) => {
        const submission = submissionsMap[task.id];
        return [
          task.id,
          submission ? await getSubmissionRevisions(submission.id) : [],
        ];
      }),
    ),
  );

  const returnedTask = tasks.find(
    (task) => submissionsMap[task.id]?.status === "returned",
  );
  const unsubmittedTask = tasks.find((task) => !submissionsMap[task.id]);
  const incompleteLesson = lessons.find(
    (lesson) => !completedSet.has(lesson.id),
  );
  const nextAction = returnedTask
    ? {
        label: `اصلاح تکلیف «${returnedTask.title}»`,
        href: "#tasks",
      }
    : unsubmittedTask
      ? {
          label: `ارسال تکلیف «${unsubmittedTask.title}»`,
          href: "#tasks",
        }
      : incompleteLesson
        ? {
            label: `ادامه درس «${incompleteLesson.title}»`,
            href: "#lessons",
          }
        : {
            label: "این فصل تکمیل شده است",
            href: "#lessons",
          };
  const previousChapter = workspace.chapters[chapterIndex - 1];
  const nextChapter = workspace.chapters[chapterIndex + 1];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-10">
      <nav
        aria-label="مسیر فصل"
        className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
      >
        <Link href="/dashboard/lms" className="hover:text-foreground">
          توانای من
        </Link>
        <ChevronLeft className="size-4" aria-hidden="true" />
        <Link
          href={`/dashboard/lms/${courseSlug}`}
          className="hover:text-foreground"
        >
          {course.title}
        </Link>
        <ChevronLeft className="size-4" aria-hidden="true" />
        <span className="font-medium text-foreground">{chapter.title}</span>
      </nav>

      <header className="rounded-3xl border bg-card p-5 shadow-sm sm:p-7">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                فصل {(chapterIndex + 1).toLocaleString("fa-IR")}
              </span>
              <CompletionState
                completed={chapter.completed_lesson_count}
                total={chapter.lesson_count}
              />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold leading-10 sm:text-3xl">
              {chapter.title}
            </h1>
            {chapter.description && (
              <p className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground">
                {chapter.description}
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <BookOpen className="size-4" aria-hidden="true" />
                {chapter.lesson_count.toLocaleString("fa-IR")} درس
              </span>
              <span className="flex items-center gap-1.5">
                <FileText className="size-4" aria-hidden="true" />
                {chapter.file_count.toLocaleString("fa-IR")} فایل
              </span>
              <span className="flex items-center gap-1.5">
                <ClipboardList className="size-4" aria-hidden="true" />
                {chapter.task_count.toLocaleString("fa-IR")} تکلیف
              </span>
            </div>
          </div>

          <div className="rounded-2xl border bg-muted/30 p-4">
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Sparkles className="size-4 text-primary" aria-hidden="true" />
              اقدام بعدی
            </p>
            <p className="mt-2 text-sm font-semibold leading-6">
              {nextAction.label}
            </p>
            <Button asChild className="mt-4 w-full">
              <Link href={nextAction.href}>
                مشاهده
                <ChevronLeft aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <LearnerStat
          label="پیشرفت فصل"
          value={`${chapter.completed_lesson_count.toLocaleString("fa-IR")} / ${chapter.lesson_count.toLocaleString("fa-IR")}`}
          helper="درس تکمیل‌شده"
        />
        <LearnerStat
          label="تکالیف ارسال‌شده"
          value={`${chapter.submitted_task_count.toLocaleString("fa-IR")} / ${chapter.task_count.toLocaleString("fa-IR")}`}
        />
        <LearnerStat
          label="مدرس این فصل"
          value={chapter.teacher_name ?? "مدرس این فصل هنوز تعیین نشده است."}
        />
        <LearnerStat
          label="منتور دوره"
          value={workspace.mentor?.mentor_name ?? "تعیین نشده"}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <main className="min-w-0 space-y-6">
          <LearnerPanel
            title="درس‌های این فصل"
            description="پس از مطالعه هر درس، وضعیت آن را به‌عنوان تکمیل‌شده ثبت کنید."
            icon={BookOpen}
          >
            <div id="lessons" className="scroll-mt-24">
              {lessons.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  هنوز درسی برای این فصل منتشر نشده است.
                </p>
              ) : (
                <ol className="divide-y rounded-xl border">
                  {lessons.map((lesson, index) => {
                    const completed = completedSet.has(lesson.id);
                    return (
                      <li
                        key={lesson.id}
                        className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"
                      >
                        <div className="flex min-w-0 gap-3">
                          <span
                            className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                              completed
                                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {completed ? (
                              <CheckCircle2
                                className="size-4"
                                aria-hidden="true"
                              />
                            ) : (
                              (index + 1).toLocaleString("fa-IR")
                            )}
                          </span>
                          <div className="min-w-0">
                            <h3 className="font-medium">{lesson.title}</h3>
                            {lesson.content && (
                              <p className="mt-1 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">
                                {lesson.content}
                              </p>
                            )}
                            {lesson.duration_min && (
                              <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                                <Clock
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                                {lesson.duration_min.toLocaleString("fa-IR")}{" "}
                                دقیقه
                              </p>
                            )}
                          </div>
                        </div>
                        <LessonCompleteButton
                          lessonId={lesson.id}
                          initiallyCompleted={completed}
                        />
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </LearnerPanel>

          <LearnerPanel
            title="فایل‌های آموزشی"
            description="فایل‌های منتشرشده برای این فصل را از مسیر امن دوره دریافت کنید."
            icon={FileText}
          >
            {files.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                فایلی برای این فصل منتشر نشده است.
              </p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {files.map((file) => (
                  <li key={file.id}>
                    <a
                      href={`/api/lms/files/${file.url.replace("/lms/files/", "")}`}
                      download
                      className="flex items-center gap-3 rounded-xl border p-4 transition hover:border-primary/40 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Download className="size-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">
                          {file.name}
                        </span>
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {formatFileSize(file.size_bytes)}
                        </span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </LearnerPanel>

          <LearnerPanel
            title="تکالیف فصل"
            description="صورت تکلیف، مهلت، وضعیت ارسال و بازخورد خود را در همین بخش پیگیری کنید."
            icon={ClipboardList}
          >
            <div id="tasks" className="scroll-mt-24">
              {tasks.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  تکلیفی برای این فصل تعریف نشده است.
                </p>
              ) : (
                <div className="space-y-4">
                  {tasks.map((task) => {
                    const submission = submissionsMap[task.id] ?? null;
                    return (
                      <article
                        key={task.id}
                        className="overflow-hidden rounded-2xl border"
                      >
                        <div className="bg-muted/30 p-4 sm:p-5">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div>
                              <h3 className="font-semibold">{task.title}</h3>
                              {task.description && (
                                <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">
                                  {task.description}
                                </p>
                              )}
                              {(taskFilesMap[task.id] ?? []).length > 0 && (
                                <div className="mt-3">
                                  <p className="mb-2 text-xs font-medium">
                                    فایل‌های صورت تکلیف
                                  </p>
                                  <ul className="flex flex-wrap gap-2">
                                    {taskFilesMap[task.id].map(
                                      (taskFile: {
                                        id: string;
                                        original_name: string;
                                      }) => (
                                        <li key={taskFile.id}>
                                          <a
                                            href={`/api/lms/task-files/${taskFile.id}`}
                                            className="inline-flex items-center gap-1 rounded-lg border bg-background px-2.5 py-1.5 text-xs text-primary hover:bg-muted"
                                          >
                                            <Download
                                              className="size-3.5"
                                              aria-hidden="true"
                                            />
                                            {taskFile.original_name}
                                          </a>
                                        </li>
                                      ),
                                    )}
                                  </ul>
                                </div>
                              )}
                            </div>
                            <span
                              className={`w-fit shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                                submission?.status === "returned"
                                  ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                                  : submission
                                    ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                                    : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {submission
                                ? SUBMISSION_LABELS[submission.status]
                                : "ارسال نشده"}
                            </span>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
                            <span>
                              نمره کامل:{" "}
                              {task.max_score.toLocaleString("fa-IR")}
                            </span>
                            <span>
                              مهلت:{" "}
                              {task.due_date
                                ? new Date(task.due_date).toLocaleDateString(
                                    "fa-IR",
                                  )
                                : "بدون محدودیت"}
                            </span>
                            {submission?.status === "graded" && (
                              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                                نمره شما:{" "}
                                {submission.score?.toLocaleString("fa-IR") ??
                                  "—"}{" "}
                                از {task.max_score.toLocaleString("fa-IR")}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="p-4 sm:p-5">
                          <TaskSubmitForm
                            taskId={task.id}
                            maxScore={task.max_score}
                            existingSubmission={submission}
                            initialRevisions={revisionsMap[task.id] ?? []}
                          />
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </LearnerPanel>
        </main>

        <aside className="space-y-4">
          <LearnerPanel title="تیم آموزشی" icon={UserRound}>
            <div className="space-y-5">
              <div>
                <p className="text-xs text-muted-foreground">مدرس این فصل</p>
                <p className="mt-1 font-semibold">
                  {chapter.teacher_name ?? "مدرس این فصل هنوز تعیین نشده است."}
                </p>
              </div>
              <div className="border-t pt-4">
                <p className="text-xs text-muted-foreground">منتور دوره</p>
                <p className="mt-1 font-semibold">
                  {workspace.mentor?.mentor_name ?? "هنوز تعیین نشده"}
                </p>
              </div>
              {workspace.mentor?.chat_session_id && (
                <Button asChild variant="outline" className="w-full">
                  <Link
                    href={`/dashboard/messages/${workspace.mentor.chat_session_id}`}
                  >
                    <MessageCircle aria-hidden="true" />
                    پیام به منتور
                  </Link>
                </Button>
              )}
            </div>
          </LearnerPanel>

          <div className="grid gap-2">
            {previousChapter && (
              <Button asChild variant="outline" className="justify-start">
                <Link
                  href={`/dashboard/lms/${courseSlug}/${previousChapter.id}`}
                >
                  <ChevronRight aria-hidden="true" />
                  فصل قبل
                </Link>
              </Button>
            )}
            {nextChapter && (
              <Button asChild className="justify-between">
                <Link href={`/dashboard/lms/${courseSlug}/${nextChapter.id}`}>
                  فصل بعد
                  <ChevronLeft aria-hidden="true" />
                </Link>
              </Button>
            )}
            <Button asChild variant="ghost" className="justify-start">
              <Link href={`/dashboard/lms/${courseSlug}`}>
                <ChevronRight aria-hidden="true" />
                بازگشت به نمای دوره
              </Link>
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
}
