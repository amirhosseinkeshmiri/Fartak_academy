import { NextResponse } from "next/server";
import { requireAuth } from "@/utils/authGuard";
import { assertTeacherForChapter } from "@/utils/lmsRbac";
import { getSubmissionById } from "@/data-layer/lms/tasks/getSubmissions";
import { gradeSubmission } from "@/data-layer/lms/tasks/gradeSubmission";
import { db } from "@/utils/db";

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
    const taskRow = await db.query<{ chapter_id: string }>(
      `SELECT chapter_id FROM lms_tasks WHERE id = $1`,
      [sub.task_id]
    );
    const chapterId = taskRow.rows[0]?.chapter_id;
    if (!chapterId) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (session.role !== "admin") {
      await assertTeacherForChapter(chapterId);
    }

    const body = await req.json();
    const status   = body.status   as "reviewing" | "graded" | "returned";
    const score    = body.score    != null ? Number(body.score) : null;
    const feedback = body.feedback as string | null;

    if (!["reviewing", "graded", "returned"].includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    await gradeSubmission(submissionId, {
      status,
      score,
      feedback,
      gradedBy: session.user_id,
    });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Forbidden";
    return NextResponse.json({ error: msg }, { status: 403 });
  }
}
