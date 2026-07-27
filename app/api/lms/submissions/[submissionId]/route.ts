import { NextResponse } from "next/server";
import { requireAuth } from "@/utils/authGuard";
import { assertTeacherForChapter } from "@/utils/lmsRbac";
import { getSubmissionById } from "@/data-layer/lms/tasks/getSubmissions";
import { gradeSubmission } from "@/data-layer/lms/tasks/gradeSubmission";
import { db } from "@/utils/db";
import {
  isReviewStatus,
  validateSubmissionScore,
} from "@/lib/lmsSubmissionPolicy";

// PATCH /api/lms/submissions/[submissionId]
// Body: { status, score?, feedback? }
// Teacher (assigned to chapter) or admin only
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ submissionId: string }> }
) {
  try {
    const { submissionId } = await params;
    const session = await requireAuth();

    const sub = await getSubmissionById(submissionId);
    if (!sub) return NextResponse.json({ error: "Not found" }, { status: 404 });

    // Verify teacher is assigned to this task's chapter
    const taskRow = await db.query<{ chapter_id: string; max_score: number }>(
      `SELECT chapter_id, max_score FROM lms_tasks WHERE id = $1`,
      [sub.task_id]
    );
    const chapterId = taskRow.rows[0]?.chapter_id;
    if (!chapterId) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (session.role !== "admin") {
      await assertTeacherForChapter(chapterId);
    }

    const body = await req.json();
    const status = body.status;
    if (!isReviewStatus(status)) {
      return NextResponse.json(
        { error: "وضعیت انتخاب‌شده معتبر نیست." },
        { status: 400 },
      );
    }
    let score: number | null;
    try {
      score = validateSubmissionScore({
        status,
        score: body.score,
        maxScore: taskRow.rows[0].max_score,
      });
    } catch {
      return NextResponse.json(
        { error: `نمره باید بین صفر و ${taskRow.rows[0].max_score} باشد.` },
        { status: 400 },
      );
    }
    const feedback = body.feedback as string | null;

    const updated = await gradeSubmission(submissionId, {
      status,
      score,
      feedback,
      gradedBy: session.user_id,
    });
    if (!updated) {
      return NextResponse.json(
        { error: "پاسخ موردنظر یافت نشد." },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message =
      err instanceof Error && err.message.includes("Unauthorized")
        ? "برای ادامه وارد حساب خود شوید."
        : "دسترسی به این پاسخ مجاز نیست.";
    return NextResponse.json({ error: message }, { status: 403 });
  }
}
