import { NextResponse } from "next/server";
import { assertTaskAccess } from "@/utils/lmsRbac";
import { getSubmissionsForTask, getStudentSubmission } from "@/data-layer/lms/tasks/getSubmissions";
import { getSubmissionRevisions } from "@/data-layer/lms/tasks/getSubmissionRevisions";

// GET /api/lms/tasks/[taskId]/submissions
// Teacher/admin → all submissions
// Student → own submission only
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const { session } = await assertTaskAccess(taskId);

    if (session.role === "user") {
      const sub = await getStudentSubmission(taskId, session.user_id);
      const revisions = sub ? await getSubmissionRevisions(sub.id) : [];
      return NextResponse.json({ submission: sub, revisions });
    }

    const submissions = await getSubmissionsForTask(taskId);
    return NextResponse.json({ submissions });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Forbidden";
    return NextResponse.json({ error: msg }, { status: 403 });
  }
}
