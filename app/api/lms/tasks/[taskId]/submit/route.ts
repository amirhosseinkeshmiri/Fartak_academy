import { NextResponse } from "next/server";
import { assertTaskAccess } from "@/utils/lmsRbac";
import { submitTask } from "@/data-layer/lms/tasks/submitTask";
import { privateLmsStoragePath } from "@/utils/lmsPrivateStorage";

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
  "image/webp",
]);

// POST /api/lms/tasks/[taskId]/submit
// Body: multipart/form-data — fields: content (optional text), file (optional)
// Returns: { submissionId }
export async function POST(
  req: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const { session } = await assertTaskAccess(taskId);

    if (session.role !== "user") {
      return NextResponse.json({ error: "Only students can submit" }, { status: 403 });
    }

    const formData = await req.formData();
    const content  = (formData.get("content") as string | null)?.trim() || null;
    const file     = formData.get("file") as File | null;

    let fileUrl:  string | null = null;
    let fileName: string | null = null;

    if (file && typeof file !== "string" && file.size > 0) {
      const MAX = 50 * 1024 * 1024;
      if (file.size > MAX) {
        return NextResponse.json({ error: "فایل بیشتر از ۵۰ مگابایت است" }, { status: 413 });
      }

      if (!ALLOWED_TYPES.has(file.type)) {
        return NextResponse.json({ error: "File type not allowed" }, { status: 415 });
      }

      const { writeFile, mkdir } = await import("fs/promises");
      const { join, extname } = await import("path");
      const { randomUUID } = await import("crypto");

      const ext   = extname(file.name) || "";
      const fname = `${randomUUID()}${ext}`;
      const dir   = privateLmsStoragePath("submissions");
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, fname), Buffer.from(await file.arrayBuffer()));

      fileUrl  = `/api/lms/submissions/files/${fname}`;
      fileName = file.name;
    }

    if (!content && !fileUrl) {
      return NextResponse.json({ error: "ارسال باید متن یا فایل داشته باشد" }, { status: 400 });
    }

    const submissionId = await submitTask(taskId, session.user_id, content, fileUrl, fileName);
    return NextResponse.json({ submissionId });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
