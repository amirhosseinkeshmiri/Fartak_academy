import { NextResponse } from "next/server";
import { requireAuth } from "@/utils/authGuard";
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

    if (session.role !== "admin" && session.role !== "teacher") {
      return NextResponse.json(
        { error: "دسترسی به این پاسخ مجاز نیست." },
        { status: 403 },
      );
    }
    const taskRow = await db.query<{
      max_score: number;
      teacher_assigned: boolean;
      student_enrolled: boolean;
    }>(
      `SELECT
         task.max_score,
         EXISTS (
           SELECT 1 FROM lms_teacher_chapter_assignments assignment
            WHERE assignment.chapter_id = task.chapter_id
              AND assignment.teacher_id = $2
         ) AS teacher_assigned,
         EXISTS (
           SELECT 1
             FROM lms_chapters chapter
             JOIN lms_enrollments enrollment
               ON enrollment.course_id = chapter.course_id
            WHERE chapter.id = task.chapter_id
              AND enrollment.user_id = submission.student_id
         ) AS student_enrolled
       FROM lms_task_submissions submission
       JOIN lms_tasks task ON task.id = submission.task_id
       WHERE submission.id = $1
       LIMIT 1`,
      [submissionId, session.user_id],
    );
    const task = taskRow.rows[0];
    if (!task) {
      return NextResponse.json({ error: "پاسخ موردنظر یافت نشد." }, { status: 404 });
    }
    if (!task.student_enrolled || (session.role === "teacher" && !task.teacher_assigned)) {
      return NextResponse.json(
        { error: "دسترسی به این پاسخ مجاز نیست." },
        { status: 403 },
      );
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
        maxScore: task.max_score,
      });
    } catch {
      return NextResponse.json(
        { error: `نمره باید بین صفر و ${task.max_score} باشد.` },
        { status: 400 },
      );
    }
    const feedback = body.feedback as string | null;

    const updated = await gradeSubmission(submissionId, {
      status,
      score,
      feedback,
      gradedBy: session.user_id,
    }, {
      role: session.role,
      teacherId: session.user_id,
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
