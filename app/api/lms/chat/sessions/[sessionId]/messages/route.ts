import { NextResponse } from "next/server";
import { getChatMessages } from "@/data-layer/lms/chat/getChatMessages";
import { sendChatMessage } from "@/data-layer/lms/chat/sendChatMessage";
import { markChatRead } from "@/data-layer/lms/chat/markChatRead";
import { assertChatAccess, assertChatSendAccess } from "@/utils/lmsRbac";
import { isCanonicalUuid } from "@/lib/lmsCommunication";

function apiError(status: number, code: string, message: string) {
  return NextResponse.json(
    { success: false, error: { code, message } },
    { status },
  );
}

// GET /api/lms/chat/sessions/[sessionId]/messages
// Query params: since=<ISO timestamp> (optional, for polling new messages only)
export async function GET(
  req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;
    if (!isCanonicalUuid(sessionId)) {
      return apiError(400, "INVALID_SESSION_ID", "شناسه گفتگو نامعتبر است.");
    }
    const { session } = await assertChatAccess(sessionId);

    const url = new URL(req.url);
    const since = url.searchParams.get("since") ?? undefined;
    if (since && Number.isNaN(Date.parse(since))) {
      return apiError(400, "INVALID_SINCE", "زمان دریافت پیام نامعتبر است.");
    }
    const initial = !since;

    const messages = await getChatMessages(sessionId, { since });

    // Auto-mark as read on load (not on polling calls to avoid DB churn)
    if (initial && session.role !== "admin") {
      await markChatRead(sessionId, session.user_id);
    }

    return NextResponse.json({ success: true, messages });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Forbidden";
    const status = msg.includes("Unauthorized")
      ? 401
      : msg.includes("not found")
        ? 404
        : 403;
    return apiError(
      status,
      status === 401
        ? "UNAUTHENTICATED"
        : status === 404
          ? "NOT_FOUND"
          : "FORBIDDEN",
      status === 401
        ? "برای ادامه وارد حساب خود شوید."
        : status === 404
          ? "گفت‌وگو یافت نشد."
          : "دسترسی به این گفت‌وگو مجاز نیست.",
    );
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
    if (!isCanonicalUuid(sessionId)) {
      return apiError(400, "INVALID_SESSION_ID", "شناسه گفتگو نامعتبر است.");
    }
    const { session } = await assertChatSendAccess(sessionId);

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return apiError(400, "INVALID_PAYLOAD", "بدنه درخواست نامعتبر است.");
    }
    const content = typeof body.content === "string" ? body.content.trim() : null;
    const fileUrl = typeof body.fileUrl === "string" ? body.fileUrl : null;
    const fileName = typeof body.fileName === "string" ? body.fileName : null;

    if (!content && !fileUrl) {
      return apiError(
        400,
        "MESSAGE_REQUIRED",
        "پیام باید متن یا فایل داشته باشد.",
      );
    }
    if (content && content.length > 10_000) {
      return apiError(400, "MESSAGE_TOO_LONG", "متن پیام بیش از حد طولانی است.");
    }
    if (fileUrl && !fileUrl.startsWith(`/api/lms/chat/sessions/${sessionId}/files/`)) {
      return apiError(400, "INVALID_FILE_URL", "آدرس فایل نامعتبر است.");
    }

    const messageId = await sendChatMessage(
      sessionId,
      session.user_id,
      content,
      fileUrl,
      fileName
    );

    return NextResponse.json({ success: true, messageId });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Forbidden";
    const status = msg.includes("Unauthorized")
      ? 401
      : msg.includes("not found")
        ? 404
        : 403;
    return apiError(
      status,
      status === 401
        ? "UNAUTHENTICATED"
        : status === 404
          ? "NOT_FOUND"
          : "FORBIDDEN",
      msg,
    );
  }
}
