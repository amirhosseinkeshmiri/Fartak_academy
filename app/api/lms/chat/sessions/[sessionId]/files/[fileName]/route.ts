import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { assertChatAccess } from "@/utils/lmsRbac";
import {
  privateFileResponse,
  privateLmsStoragePath,
  resolvePrivateLmsFile,
} from "@/utils/lmsPrivateStorage";
import { isCanonicalUuid } from "@/lib/lmsCommunication";

function apiError(status: number, code: string, message: string) {
  return NextResponse.json(
    { success: false, error: { code, message } },
    { status },
  );
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ sessionId: string; fileName: string }> }
) {
  try {
    const { sessionId, fileName } = await params;
    if (!isCanonicalUuid(sessionId)) {
      return apiError(400, "INVALID_SESSION_ID", "شناسه گفتگو نامعتبر است.");
    }
    await assertChatAccess(sessionId);

    const baseDir = privateLmsStoragePath("chat", sessionId);
    const resolved = resolvePrivateLmsFile(baseDir, fileName);
    if (!resolved) {
      return apiError(403, "FORBIDDEN", "دسترسی به فایل مجاز نیست.");
    }

    const buffer = await readFile(resolved);
    return privateFileResponse(buffer, fileName);
  } catch (error) {
    const message = error instanceof Error ? error.message : "File not found";
    const status = message.includes("Forbidden") ? 403 : message.includes("Unauthorized") ? 401 : 404;
    return apiError(
      status,
      status === 401
        ? "UNAUTHENTICATED"
        : status === 403
          ? "FORBIDDEN"
          : "FILE_NOT_FOUND",
      status === 404
        ? "فایل یافت نشد."
        : status === 401
          ? "برای ادامه وارد حساب خود شوید."
          : "دسترسی به فایل مجاز نیست.",
    );
  }
}
