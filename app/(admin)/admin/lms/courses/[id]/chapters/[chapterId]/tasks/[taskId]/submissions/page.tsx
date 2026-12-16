import { adminGetTaskById } from "@/data-layer/lms/tasks/adminLmsTasks";
import { getSubmissionsForTask } from "@/data-layer/lms/tasks/getSubmissions";
import { getSubmissionRevisions } from "@/data-layer/lms/tasks/getSubmissionRevisions";
import { GradeSubmissionForm } from "@/features/lms/tasks/GradeSubmissionForm";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | پاسخ‌های تکلیف" };

export default async function AdminTaskSubmissionsPage({
  params,
}: {
  params: Promise<{ id: string; chapterId: string; taskId: string }>;
}) {
  const { id: courseId, chapterId, taskId } = await params;

  const task = await adminGetTaskById(taskId);
  if (
    !task ||
    task.chapter_id !== chapterId ||
    task.course_id !== courseId
  ) notFound();

  const submissionRows = await getSubmissionsForTask(taskId);
  const submissions = await Promise.all(
    submissionRows.map(async (submission) => ({
      ...submission,
      revisions: await getSubmissionRevisions(submission.id),
    })),
  );

  const graded   = submissions.filter((s) => s.status === "graded").length;
  const pending  = submissions.filter((s) => ["submitted", "reviewing"].includes(s.status)).length;

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">پاسخ‌های تکلیف</h1>
        <p className="text-sm text-muted-foreground mt-1">{task.title}</p>
        <div className="flex gap-4 mt-2 text-sm text-muted-foreground">
          <span>{submissions.length} ارسال</span>
          <span>{graded} نمره‌گذاری‌شده</span>
          <span>{pending} در انتظار</span>
        </div>
      </div>

      {submissions.length === 0 ? (
        <p className="text-muted-foreground">هنوز پاسخی ارسال نشده</p>
      ) : (
        <div className="flex flex-col gap-4">
          {submissions.map((sub) => (
            <GradeSubmissionForm
              key={sub.id}
              submission={sub}
              maxScore={task.max_score}
              revisions={sub.revisions}
            />
          ))}
        </div>
      )}

      <Link
        href={`/admin/lms/courses/${courseId}/chapters/${chapterId}/tasks`}
        className="text-sm text-primary hover:underline"
      >
        ← بازگشت به تکالیف
      </Link>
    </div>
  );
}
