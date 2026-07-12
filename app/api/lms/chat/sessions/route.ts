import { NextResponse } from "next/server";
import { getChatSessions, getOrCreateChatSession } from "@/data-layer/lms/chat/getChatSessions";
import { assertMentorForStudent } from "@/utils/lmsRbac";
import { requireAuth } from "@/utils/authGuard";

// GET /api/lms/chat/sessions — list sessions for the caller
export async function GET() {
  try {
    const sessions = await getChatSessions();
    return NextResponse.json({ sessions });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unauthorized";
    return NextResponse.json({ error: msg }, { status: 401 });
  }
}

// POST /api/lms/chat/sessions — mentor or admin creates (or retrieves) a session
// Body: { studentId, courseId }
export async function POST(req: Request) {
  try {
    const { studentId, courseId } = await req.json();
    if (!studentId || !courseId) {
      return NextResponse.json({ error: "studentId and courseId required" }, { status: 400 });
    }

    const session = await requireAuth();
    const mentorId = session.user_id;

    // Ensure caller is assigned mentor or admin
    await assertMentorForStudent(studentId, courseId);

    const sessionId = await getOrCreateChatSession(mentorId, studentId, courseId);
    return NextResponse.json({ sessionId });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Forbidden";
    return NextResponse.json({ error: msg }, { status: 403 });
  }
}
