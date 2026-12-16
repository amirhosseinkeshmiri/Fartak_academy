import { NextResponse } from "next/server";
import { requireMentor } from "@/utils/authGuard";
import { deleteMentorSession } from "@/data-layer/lms/mentor/getMentorSessions";

// DELETE /api/lms/mentor/sessions/[sessionId]
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;
    const session = await requireMentor();
    const deleted = await deleteMentorSession(sessionId, session.user_id);
    if (!deleted) {
      return NextResponse.json({ error: "دسترسی مجاز نیست." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "دسترسی مجاز نیست." }, { status: 403 });
  }
}
