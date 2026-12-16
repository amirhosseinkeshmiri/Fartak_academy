import { assertMentorForStudentCourse } from "@/utils/lmsRbac";
import {
  getMentorStudentProgress,
  getMentorStudentTaskScores,
} from "@/data-layer/lms/mentor/getStudentProgress";
import { getSubmissionRevisions } from "@/data-layer/lms/tasks/getSubmissionRevisions";
import { getMentorNote } from "@/data-layer/lms/mentor/getMentorNotes";
import { getMentorSessions } from "@/data-layer/lms/mentor/getMentorSessions";
import { getMentorStudents } from "@/data-layer/lms/rbac/getMentorStudents";
import { getOrCreateChatSession } from "@/data-layer/lms/chat/getChatSessions";
import { MentorNoteEditor } from "@/features/lms/mentor/MentorNoteEditor";
import { SessionLogForm } from "@/features/lms/mentor/SessionLogForm";
import { CourseProgressBar } from "@/features/lms/student/CourseProgressBar";
import { getSession } from "@/data-layer/user/getSession";
import { db } from "@/utils/db";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ChevronLeft, MessageCircle } from "lucide-react";
import { redirect, notFound } from "next/navigation";
import type { Metadata } from "next";
import { SubmissionRevisionHistory } from "@/features/lms/tasks/TaskSubmitForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | پروفایل دانشجو" };

const STATUS_LABELS: Record<string, string> = {
  submitted: "ارسال‌شده", reviewing: "بررسی", graded: "نمره‌گذاری", returned: "برگشتی",
};
const STATUS_COLORS: Record<string, string> = {
  submitted: "bg-blue-100 text-blue-700", reviewing: "bg-yellow-100 text-yellow-700",
  graded: "bg-green-100 text-green-700",  returned: "bg-red-100 text-red-700",
};

export default async function MentorStudentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ courseId?: string }>;
}) {
  const { studentId } = await params;
  const { courseId } = await searchParams;
  if (!courseId) notFound();

  const authSession = await getSession();
  if (!authSession) redirect("/login");

  try {
    await assertMentorForStudentCourse(studentId, courseId);
  } catch {
    notFound();
  }

  // Student info
  const studentRow = await db.query<{ phone: string; first_name: string | null; last_name: string | null; email: string | null }>(
    `SELECT u.phone, ui.first_name, ui.last_name, ui.email
       FROM users u LEFT JOIN users_info ui ON ui.user_id = u.id
      WHERE u.id = $1`,
    [studentId]
  );
  const student = studentRow.rows[0];
  if (!student) notFound();

  const studentName = student.first_name || student.last_name
    ? `${student.first_name ?? ""} ${student.last_name ?? ""}`.trim()
    : student.phone;

  const [progress, taskScoreRows, note, sessions, allStudents] = await Promise.all([
    getMentorStudentProgress(authSession.user_id, studentId, courseId),
    getMentorStudentTaskScores(authSession.user_id, studentId, courseId),
    getMentorNote(authSession.user_id, studentId),
    getMentorSessions(authSession.user_id, studentId, courseId),
    getMentorStudents(courseId),
  ]);
  const taskScores = await Promise.all(
    taskScoreRows.map(async (task) => ({
      ...task,
      revisions: task.submission_id
        ? await getSubmissionRevisions(task.submission_id)
        : [],
    })),
  );

  // Build course list for session form
  const courses = progress.map((p) => ({ id: p.course_id, title: p.course_title }));

  // Find any assignment to get a courseId for chat
  const anyStudent = allStudents.find((s) => s.student_id === studentId);

  async function openChat() {
    "use server";
    if (!anyStudent) redirect("/lms/mentor/students");
    const sessionId = await getOrCreateChatSession(authSession!.user_id, studentId, anyStudent.course_id);
    redirect(`/lms/mentor/chat/${sessionId}`);
  }

  const totalCompleted = progress.reduce((n, p) => n + p.completed_lessons, 0);
  const totalLessons   = progress.reduce((n, p) => n + p.total_lessons, 0);
  const gradedTasks    = taskScores.filter((t) => t.status === "graded" && t.score != null);
  const avgScore       = gradedTasks.length > 0
    ? Math.round(gradedTasks.reduce((s, t) => s + (t.score ?? 0), 0) / gradedTasks.length)
    : null;

  return (
    <div className="flex flex-col gap-8 max-w-3xl">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/lms/mentor/students" className="hover:text-foreground transition-colors">دانشجویانم</Link>
        <ChevronLeft className="w-4 h-4" />
        <span className="text-foreground font-medium">{studentName}</span>
      </div>

      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{studentName}</h1>
          <p className="text-sm text-muted-foreground">{student.phone}</p>
          {student.email && <p className="text-sm text-muted-foreground">{student.email}</p>}
        </div>
        {anyStudent && (
          <form action={openChat}>
            <Button type="submit" variant="outline" size="sm">
              <MessageCircle className="w-4 h-4 me-1" />
              چت
            </Button>
          </form>
        )}
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="border rounded-xl p-3 text-center">
          <p className="text-xl font-bold">{totalCompleted}/{totalLessons}</p>
          <p className="text-xs text-muted-foreground">درس تکمیل‌شده</p>
        </div>
        <div className="border rounded-xl p-3 text-center">
          <p className="text-xl font-bold">{gradedTasks.length}/{taskScores.length}</p>
          <p className="text-xs text-muted-foreground">تکلیف نمره‌گذاری</p>
        </div>
        <div className="border rounded-xl p-3 text-center">
          <p className="text-xl font-bold">{avgScore ?? "—"}</p>
          <p className="text-xs text-muted-foreground">میانگین نمره</p>
        </div>
      </div>

      {/* Course progress */}
      {progress.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-semibold">پیشرفت دوره‌ها</h2>
          {progress.map((p) => (
            <div key={p.course_id} className="border rounded-xl p-4 flex flex-col gap-2">
              <p className="font-medium text-sm">{p.course_title}</p>
              <CourseProgressBar completed={p.completed_lessons} total={p.total_lessons} />
              <div className="flex gap-4 text-xs text-muted-foreground">
                <span>{p.completed_lessons}/{p.total_lessons} درس</span>
                <span>{p.graded_tasks}/{p.total_tasks} تکلیف نمره‌گذاری</span>
                {p.avg_score != null && <span>میانگین نمره: {p.avg_score}</span>}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Task scores */}
      {taskScores.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-semibold">نمرات تکالیف</h2>
          <div className="border rounded-xl divide-y overflow-hidden">
            {taskScores.map((t) => (
              <div key={t.task_id} className="space-y-3 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{t.task_title}</p>
                    <p className="text-xs text-muted-foreground">{t.chapter_title} — {t.course_title}</p>
                  </div>
                  {t.status ? (
                    t.status === "graded" ? (
                      <span className="text-sm font-bold text-green-700 dark:text-green-400 shrink-0">
                        {t.score ?? "?"}/{t.max_score}
                      </span>
                    ) : (
                      <span className={`text-xs px-2.5 py-1 rounded-full font-medium shrink-0 ${STATUS_COLORS[t.status] ?? ""}`}>
                        {STATUS_LABELS[t.status] ?? t.status}
                      </span>
                    )
                  ) : (
                    <span className="text-xs text-muted-foreground shrink-0">ارسال نشده</span>
                  )}
                </div>
                {t.feedback && (
                  <p className="rounded-lg bg-muted/50 p-2 text-sm">
                    بازخورد مدرس: {t.feedback}
                  </p>
                )}
                <SubmissionRevisionHistory revisions={t.revisions} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Sessions */}
      <section>
        <SessionLogForm
          studentId={studentId}
          courses={courses}
          initialSessions={sessions}
        />
      </section>

      {/* Notes */}
      <section>
        <MentorNoteEditor
          studentId={studentId}
          courseId={courseId}
          initialContent={note?.content ?? ""}
          initialUpdatedAt={note?.updated_at ?? null}
        />
      </section>
    </div>
  );
}
