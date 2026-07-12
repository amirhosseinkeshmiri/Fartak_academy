import { NextResponse } from "next/server";
import { getChatMessages } from "@/data-layer/lms/chat/getChatMessages";
import { sendChatMessage } from "@/data-layer/lms/chat/sendChatMessage";
import { markChatRead } from "@/data-layer/lms/chat/markChatRead";
import { assertChatAccess } from "@/utils/lmsRbac";

// GET /api/lms/chat/sessions/[sessionId]/messages
// Query params: since=<ISO timestamp> (optional, for polling new messages only)
export async function GET(
  req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;
    const { session } = await assertChatAccess(sessionId);

    const url = new URL(req.url);
    const since = url.searchParams.get("since") ?? undefined;
    const initial = !since;

    const messages = await getChatMessages(sessionId, { since });

    // Auto-mark as read on load (not on polling calls to avoid DB churn)
    if (initial) {
      await markChatRead(sessionId, session.user_id);
    }

    return NextResponse.json({ messages });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Forbidden";
    const status = msg.includes("Not found") ? 404 : 403;
    return NextResponse.json({ error: msg }, { status });
  }
}

// POST /api/lms/chat/sessions/[sessionId]/messages
// Body: { content?: string, fileUrl?: string, fileName?: string }
export async function POST(
  req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;
    const { session } = await assertChatAccess(sessionId);

    const body = await req.json();
    const content  = (body.content  as string | null) ?? null;
    const fileUrl  = (body.fileUrl  as string | null) ?? null;
    const fileName = (body.fileName as string | null) ?? null;

    if (!content?.trim() && !fileUrl) {
      return NextResponse.json({ error: "Message must have content or a file" }, { status: 400 });
    }
    if (fileUrl && !fileUrl.startsWith(`/api/lms/chat/sessions/${sessionId}/files/`)) {
      return NextResponse.json({ error: "Invalid file URL" }, { status: 400 });
    }

    const messageId = await sendChatMessage(
      sessionId,
      session.user_id,
      content?.trim() || null,
      fileUrl,
      fileName
    );

    return NextResponse.json({ messageId });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Forbidden";
    return NextResponse.json({ error: msg }, { status: 403 });
  }
}
