import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileText,
  MessageCircle,
  Sparkles,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getSession } from "@/data-layer/user/getSession";
import { getLmsCourse } from "@/data-layer/lms/courses/getLmsCourse";
import { getStudentCourseWorkspace } from "@/data-layer/lms/student/getStudentCourseWorkspace";
import {
  getNextStudentCourseSession,
  getStudentCourseSchedule,
} from "@/data-layer/lms/schedule/lmsCourseSchedule";
import { CourseProgressBar } from "@/features/lms/student/CourseProgressBar";
import { StudentCourseSchedule } from "@/features/lms/student/StudentCourseSchedule";
import {
  CompletionState,
  LearnerPanel,
  LearnerStat,
  ReturnedTaskNotice,
} from "@/features/lms/student/LearnerWorkspaceUI";
import {
  assertStudentCourseAccess,
  StudentCourseAccessError,
} from "@/utils/lmsRbac";
import { deriveLmsCourseDeliveryStatus } from "@/lib/lmsCourseDeliveryStatus";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}): Promise<Metadata> {
  const { courseSlug } = await params;
  const data = await getLmsCourse(courseSlug);
  return {
    title: data.course
      ? `${data.course.title} | توانای فرتاک`
      : "توانا | فرتاک",
  };
}

export default async function LmsCourseDetailPage({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}) {
  const { courseSlug } = await params;
  const session = await getSession();
  if (!session) redirect("/login");

  const courseResult = await getLmsCourse(courseSlug);
  if (courseResult.status >= 500) {
    throw new Error("LMS_COURSE_LOAD_FAILED");
  }
  const { course } = courseResult;
  if (!course) notFound();

  try {
    await assertStudentCourseAccess(course.id);
  } catch (error) {
    if (error instanceof StudentCourseAccessError) {
      if (error.code === "UNAUTHENTICATED") redirect("/login");
      redirect("/dashboard/lms?access=denied");
    }
    throw error;
  }

  const [workspace, schedule, nextSession] = await Promise.all([
    getStudentCourseWorkspace(course.id, session.user_id),
    getStudentCourseSchedule(course.id, session.user_id),
    getNextStudentCourseSession(course.id, session.user_id),
  ]);
  const deliveryStatus = deriveLmsCourseDeliveryStatus(schedule);
  const totalLessons = workspace.chapters.reduce(
    (total, chapter) => total + chapter.lesson_count,
    0,
  );
  const completedLessons = workspace.chapters.reduce(
    (total, chapter) => total + chapter.completed_lesson_count,
    0,
  );
  const totalTasks = workspace.chapters.reduce(
    (total, chapter) => total + chapter.task_count,
    0,
  );
  const submittedTasks = workspace.chapters.reduce(
    (total, chapter) => total + chapter.submitted_task_count,
    0,
  );
  const returnedTasks = workspace.chapters.reduce(
    (total, chapter) => total + chapter.returned_task_count,
    0,
  );
  const remainingTasks =
    Math.max(totalTasks - submittedTasks, 0) + returnedTasks;

  const courseComplete = totalLessons > 0 && completedLessons === totalLessons;
  const learningStatus = courseComplete
    ? "تکمیل‌شده"
    : completedLessons === 0 && submittedTasks === 0
      ? "شروع نشده"
      : "در حال یادگیری";
  const returnedChapter = workspace.chapters.find(
    (chapter) => chapter.returned_task_count > 0,
  );
  const unsubmittedChapter = workspace.chapters.find(
    (chapter) => chapter.submitted_task_count < chapter.task_count,
  );
  const incompleteChapter = workspace.chapters.find(
    (chapter) => chapter.completed_lesson_count < chapter.lesson_count,
  );
  const nextChapter =
    returnedChapter ??
    unsubmittedChapter ??
    incompleteChapter ??
    workspace.chapters[0];
  const nextActionLabel = returnedChapter
    ? "اصلاح تکلیف"
    : unsubmittedChapter
      ? "ارسال تکلیف"
      : incompleteChapter
        ? "ادامه یادگیری"
        : "مرور دوره";
  const nextActionHref = nextChapter
    ? `/dashboard/lms/${courseSlug}/${nextChapter.id}${
        returnedChapter || unsubmittedChapter ? "#tasks" : ""
      }`
    : null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-10">
      <nav
        aria-label="مسیر دوره"
        className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
      >
        <Link href="/dashboard/lms" className="hover:text-foreground">
          توانای من
        </Link>
        <ChevronLeft className="size-4" aria-hidden="true" />
        <span className="font-medium text-foreground">{course.title}</span>
      </nav>

      <header className="overflow-hidden rounded-3xl bg-gradient-to-l from-sky-700 via-blue-700 to-indigo-800 p-6 text-white shadow-lg sm:p-8">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-end">
          <div>
            <p className="text-sm font-medium text-blue-100">
              فضای آموزشی دوره
            </p>
            <h1 className="mt-2 text-2xl font-extrabold leading-10 sm:text-3xl">
              {course.title}
            </h1>
            {course.description && (
              <p className="mt-3 max-w-3xl text-sm leading-7 text-blue-50/90">
                {course.description}
              </p>
            )}
            <p className="mt-4 inline-flex rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">
              وضعیت یادگیری شما: {learningStatus}
            </p>
            <div className="mt-5 max-w-xl rounded-2xl bg-white/10 p-4 backdrop-blur-sm">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span>پیشرفت کل دوره</span>
                <span className="font-bold">
                  {completedLessons.toLocaleString("fa-IR")} از{" "}
                  {totalLessons.toLocaleString("fa-IR")} درس
                </span>
              </div>
              <CourseProgressBar
                completed={completedLessons}
                total={totalLessons}
              />
            </div>
          </div>

          {nextChapter && nextActionHref && (
            <div className="rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-sm">
              <p className="flex items-center gap-2 text-xs text-blue-100">
                <Sparkles className="size-4" aria-hidden="true" />
                {nextActionLabel === "مرور دوره"
                  ? "مرور مسیر آموزشی"
                  : "گام بعدی پیشنهادی"}
              </p>
              <p className="mt-2 font-semibold">{nextChapter.title}</p>
              <Button
                asChild
                className="mt-4 w-full bg-white text-blue-800 hover:bg-blue-50"
              >
                <Link href={nextActionHref}>
                  {nextActionLabel}
                  <ChevronLeft aria-hidden="true" />
                </Link>
              </Button>
            </div>
          )}
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <LearnerStat
          label="فصل‌ها"
          value={workspace.chapters.length.toLocaleString("fa-IR")}
          helper="به ترتیب مسیر آموزشی"
        />
        <LearnerStat
          label="درس‌های تکمیل‌شده"
          value={`${completedLessons.toLocaleString("fa-IR")} / ${totalLessons.toLocaleString("fa-IR")}`}
        />
        <LearnerStat
          label="تکالیف باقی‌مانده"
          value={remainingTasks.toLocaleString("fa-IR")}
          helper={`${submittedTasks.toLocaleString("fa-IR")} از ${totalTasks.toLocaleString("fa-IR")} تکلیف ارسال شده`}
        />
        <LearnerStat
          label="منتور دوره"
          value={workspace.mentor?.mentor_name ?? "تعیین نشده"}
        />
      </div>

      <StudentCourseSchedule
        items={schedule}
        nextSession={nextSession}
        deliveryStatus={deliveryStatus}
        courseSlug={courseSlug}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <LearnerPanel
          title="مسیر فصل‌ها"
          description="فصل‌ها را به ترتیب پیش ببرید و وضعیت درس‌ها و تکالیف هر بخش را یکجا ببینید."
          icon={BookOpen}
        >
          {workspace.chapters.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              محتوای این دوره هنوز منتشر نشده است.
            </p>
          ) : (
            <ol className="space-y-3">
              {workspace.chapters.map((chapter, index) => (
                <li key={chapter.id}>
                  <Link
                    href={`/dashboard/lms/${courseSlug}/${chapter.id}`}
                    className="group block rounded-2xl border p-4 transition hover:border-primary/40 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                        {(index + 1).toLocaleString("fa-IR")}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <h3 className="font-semibold group-hover:text-primary">
                              {chapter.title}
                            </h3>
                            {chapter.teacher_name && (
                              <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                                <UserRound
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                                مدرس فصل: {chapter.teacher_name}
                              </p>
                            )}
                          </div>
                          <CompletionState
                            completed={chapter.completed_lesson_count}
                            total={chapter.lesson_count}
                          />
                        </div>

                        <div className="mt-4 grid grid-cols-3 gap-2 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <BookOpen className="size-3.5" aria-hidden="true" />
                            {chapter.completed_lesson_count.toLocaleString(
                              "fa-IR",
                            )}
                            /{chapter.lesson_count.toLocaleString("fa-IR")} درس
                          </span>
                          <span className="flex items-center gap-1">
                            <ClipboardList
                              className="size-3.5"
                              aria-hidden="true"
                            />
                            {chapter.task_count.toLocaleString("fa-IR")} تکلیف
                          </span>
                          <span className="flex items-center gap-1">
                            <FileText className="size-3.5" aria-hidden="true" />
                            {chapter.file_count.toLocaleString("fa-IR")} فایل
                          </span>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                          <ReturnedTaskNotice
                            count={chapter.returned_task_count}
                          />
                          <span className="mr-auto inline-flex items-center gap-1 text-xs font-medium text-primary">
                            ورود به فصل
                            <ChevronLeft
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </LearnerPanel>

        <aside className="space-y-4">
          <LearnerPanel title="همراهان آموزشی" icon={UserRound}>
            <div className="space-y-5">
              <div>
                <p className="text-xs text-muted-foreground">منتور دوره</p>
                <p className="mt-1 font-semibold">
                  {workspace.mentor?.mentor_name ?? "هنوز تعیین نشده"}
                </p>
                {workspace.mentor?.mentor_phone && (
                  <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
                    {workspace.mentor.mentor_phone}
                  </p>
                )}
              </div>
              {workspace.mentor?.chat_session_id ? (
                <Button asChild variant="outline" className="w-full">
                  <Link
                    href={`/dashboard/messages/${workspace.mentor.chat_session_id}`}
                  >
                    <MessageCircle aria-hidden="true" />
                    گفت‌وگو با منتور
                  </Link>
                </Button>
              ) : workspace.mentor ? (
                <p className="rounded-xl bg-muted p-3 text-xs leading-6 text-muted-foreground">
                  گفت‌وگو پس از ایجاد جلسه پیام توسط منتور در دسترس قرار
                  می‌گیرد.
                </p>
              ) : null}
            </div>
          </LearnerPanel>

          <Button asChild variant="ghost" className="w-full justify-between">
            <Link href="/dashboard/messages">
              همه پیام‌ها
              <ChevronRight aria-hidden="true" />
            </Link>
          </Button>
        </aside>
      </div>
    </div>
  );
}
