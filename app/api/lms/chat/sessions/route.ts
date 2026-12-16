import { NextResponse } from "next/server";
import {
  getChatSessions,
  getOrCreateChatSession,
  getOrCreateMentorTeacherChatSession,
} from "@/data-layer/lms/chat/getChatSessions";
import { assertMentorForStudent } from "@/utils/lmsRbac";
import { requireAuth } from "@/utils/authGuard";
import { isCanonicalUuid } from "@/lib/lmsCommunication";

function apiError(status: number, code: string, message: string) {
  return NextResponse.json(
    { success: false, error: { code, message } },
    { status },
  );
}

// GET /api/lms/chat/sessions — list sessions for the caller
export async function GET() {
  try {
    const sessions = await getChatSessions();
    return NextResponse.json({ success: true, sessions });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unauthorized";
    const status = msg.includes("Unauthorized") ? 401 : 403;
    return apiError(
      status,
      status === 401 ? "UNAUTHENTICATED" : "FORBIDDEN",
      status === 401
        ? "برای ادامه وارد حساب خود شوید."
        : "دسترسی به گفت‌وگو مجاز نیست.",
    );
  }
}

// POST /api/lms/chat/sessions
// Existing body: { studentId, courseId }
// Course-teacher body: { conversationType: "mentor_teacher", courseId }
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return apiError(400, "INVALID_PAYLOAD", "بدنه درخواست نامعتبر است.");
  }

  try {
    const session = await requireAuth();
    const conversationType =
      body.conversationType === "mentor_teacher"
        ? "mentor_teacher"
        : "mentor_student";

    if (!isCanonicalUuid(body.courseId)) {
      return apiError(400, "INVALID_COURSE_ID", "شناسه دوره نامعتبر است.");
    }

    if (conversationType === "mentor_teacher") {
      if (session.role !== "mentor") {
        return apiError(
          403,
          "FORBIDDEN",
          "فقط منتور مرتبط با دوره می‌تواند گفتگو را آغاز کند.",
        );
      }
      const sessionId = await getOrCreateMentorTeacherChatSession(
        body.courseId,
      );
      return NextResponse.json({ success: true, sessionId });
    }

    if (!isCanonicalUuid(body.studentId)) {
      return apiError(400, "INVALID_STUDENT_ID", "شناسه دانشجو نامعتبر است.");
    }

    await assertMentorForStudent(body.studentId, body.courseId);
    const sessionId = await getOrCreateChatSession(
      session.user_id,
      body.studentId,
      body.courseId,
    );
    return NextResponse.json({ success: true, sessionId });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Forbidden";
    const status = msg.includes("Unauthorized")
      ? 401
      : msg.includes("Invalid")
        ? 400
        : msg.includes("not found")
          ? 404
          : 403;
    return apiError(
      status,
      status === 401
        ? "UNAUTHENTICATED"
        : status === 400
          ? "INVALID_REQUEST"
          : status === 404
            ? "NOT_FOUND"
            : "FORBIDDEN",
      status === 401
        ? "برای ادامه وارد حساب خود شوید."
        : status === 400
          ? "درخواست گفت‌وگو معتبر نیست."
          : status === 404
            ? "گفت‌وگو یافت نشد."
            : "دسترسی به گفت‌وگو مجاز نیست.",
    );
  }
}
