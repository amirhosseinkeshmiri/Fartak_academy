import { getPendingSubmissions } from "@/data-layer/lms/teacher/getPendingSubmissions";
import { requireTeacher } from "@/utils/authGuard";
import { GradeSubmissionForm } from "@/features/lms/tasks/GradeSubmissionForm";
import { getSubmissionById } from "@/data-layer/lms/tasks/getSubmissions";
import { getSubmissionRevisions } from "@/data-layer/lms/tasks/getSubmissionRevisions";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | تکالیف در انتظار" };

export default async function TeacherPendingSubmissionsPage() {
  await requireTeacher();
  const pending = await getPendingSubmissions();

  // Group by chapter
  const byChapter = pending.reduce<
    Record<string, { chapter_title: string; course_title: string; items: typeof pending }>
  >((acc, s) => {
    if (!acc[s.chapter_id]) {
      acc[s.chapter_id] = { chapter_title: s.chapter_title, course_title: s.course_title, items: [] };
    }
    acc[s.chapter_id].items.push(s);
    return acc;
  }, {});

  // Build GradeSubmissionForm props for each pending submission
  const submissionDetails = await Promise.all(
    pending.map(async (s) => {
      const [sub, revisions] = await Promise.all([
        getSubmissionById(s.submission_id),
        getSubmissionRevisions(s.submission_id),
      ]);
      return {
        pendingId: s.submission_id,
        sub,
        maxScore: s.max_score,
        revisions,
      };
    })
  );
  const detailMap = Object.fromEntries(
    submissionDetails.filter((d) => d.sub).map((d) => [d.pendingId, d])
  );

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">تکالیف در انتظار بررسی</h1>
        <p className="text-sm text-muted-foreground mt-1">{pending.length} مورد</p>
      </div>

      {pending.length === 0 ? (
        <div className="border rounded-xl p-10 text-center text-muted-foreground">
          هیچ تکلیفی در انتظار بررسی نیست
        </div>
      ) : (
        Object.entries(byChapter).map(([chapterId, group]) => (
          <section key={chapterId} className="flex flex-col gap-3">
            <h2 className="font-semibold text-sm text-muted-foreground">
              {group.course_title} / {group.chapter_title}
            </h2>
            {group.items.map((s) => {
              const detail = detailMap[s.submission_id];
              if (!detail?.sub) return null;
              return (
                <div key={s.submission_id} className="flex flex-col gap-1">
                  <p className="text-xs text-muted-foreground px-1">{s.task_title}</p>
                  <GradeSubmissionForm
                    submission={detail.sub}
                    maxScore={detail.maxScore}
                    revisions={detail.revisions}
                  />
                </div>
              );
            })}
          </section>
        ))
      )}
    </div>
  );
}
