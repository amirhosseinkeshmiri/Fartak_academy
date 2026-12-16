import { NextResponse } from "next/server";
import { assertChatSendAccess } from "@/utils/lmsRbac";
import { writeFile, mkdir } from "fs/promises";
import { join, extname } from "path";
import { randomUUID } from "crypto";
import { privateLmsStoragePath } from "@/utils/lmsPrivateStorage";
import { isCanonicalUuid } from "@/lib/lmsCommunication";

const CHAT_FILES_DIR = privateLmsStoragePath("chat");
const MAX_SIZE = 20 * 1024 * 1024; // 20 MB

const ALLOWED_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/zip",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

function apiError(status: number, code: string, message: string) {
  return NextResponse.json(
    { success: false, error: { code, message } },
    { status },
  );
}

// POST /api/lms/chat/sessions/[sessionId]/files
// multipart/form-data — field name: "file"
// Returns: { url: string, fileName: string }
export async function POST(
  req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;
    if (!isCanonicalUuid(sessionId)) {
      return apiError(400, "INVALID_SESSION_ID", "شناسه گفتگو نامعتبر است.");
    }
    await assertChatSendAccess(sessionId);

    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return apiError(400, "FILE_REQUIRED", "فایلی انتخاب نشده است.");
    }

    const f = file as File;
    if (f.size > MAX_SIZE) {
      return apiError(413, "FILE_TOO_LARGE", "حجم فایل بیشتر از ۲۰ مگابایت است.");
    }
    if (!ALLOWED_TYPES.has(f.type)) {
      return apiError(415, "FILE_TYPE_NOT_ALLOWED", "نوع فایل مجاز نیست.");
    }

    const ext   = extname(f.name) || "";
    const fname = `${randomUUID()}${ext}`;
    const dir   = join(CHAT_FILES_DIR, sessionId);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, fname), Buffer.from(await f.arrayBuffer()));

    const url = `/api/lms/chat/sessions/${sessionId}/files/${fname}`;
    return NextResponse.json({ success: true, url, fileName: f.name });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Error";
    const status = msg.includes("Unauthorized")
      ? 401
      : msg.includes("Forbidden")
        ? 403
        : msg.includes("not found")
          ? 404
          : 500;
    return apiError(
      status,
      status === 401
        ? "UNAUTHENTICATED"
        : status === 403
          ? "FORBIDDEN"
          : status === 404
            ? "SESSION_NOT_FOUND"
            : "UPLOAD_FAILED",
      status === 500
        ? "آپلود فایل انجام نشد."
        : status === 401
          ? "برای ادامه وارد حساب خود شوید."
          : "دسترسی به این گفت‌وگو مجاز نیست.",
    );
  }
}
