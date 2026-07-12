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
    await deleteMentorSession(sessionId, session.user_id);
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Error" }, { status: 403 });
  }
}
