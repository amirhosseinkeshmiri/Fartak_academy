import { NextResponse } from "next/server";
import { assertChatAccess } from "@/utils/lmsRbac";
import { writeFile, mkdir } from "fs/promises";
import { join, extname } from "path";
import { randomUUID } from "crypto";
import { privateLmsStoragePath } from "@/utils/lmsPrivateStorage";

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

// POST /api/lms/chat/sessions/[sessionId]/files
// multipart/form-data — field name: "file"
// Returns: { url: string, fileName: string }
export async function POST(
  req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;
    await assertChatAccess(sessionId);

    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const f = file as File;
    if (f.size > MAX_SIZE) {
      return NextResponse.json({ error: "File exceeds 20 MB limit" }, { status: 413 });
    }
    if (!ALLOWED_TYPES.has(f.type)) {
      return NextResponse.json({ error: "File type not allowed" }, { status: 415 });
    }

    const ext   = extname(f.name) || "";
    const fname = `${randomUUID()}${ext}`;
    const dir   = join(CHAT_FILES_DIR, sessionId);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, fname), Buffer.from(await f.arrayBuffer()));

    const url = `/api/lms/chat/sessions/${sessionId}/files/${fname}`;
    return NextResponse.json({ url, fileName: f.name });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
