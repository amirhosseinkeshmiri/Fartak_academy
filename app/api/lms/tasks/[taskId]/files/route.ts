import { NextRequest, NextResponse } from "next/server";
import { db } from "@/utils/db";
import { assertTaskAccess } from "@/utils/lmsRbac";
import { getTaskFiles } from "@/data-layer/lms/tasks/getTaskFiles";
import {
  cleanupPrivateLmsFile,
  deleteQuarantinedPrivateLmsFile,
  finalizeStagedPrivateLmsFile,
  LmsFileValidationError,
  quarantinePrivateLmsFile,
  resolvePrivateLmsStorageKey,
  restoreQuarantinedPrivateLmsFile,
  stagePrivateLmsFile,
  validateLmsAssignmentFile,
  type StagedPrivateLmsFile,
} from "@/utils/lmsPrivateStorage";

function safeUploadError(error: unknown) {
  if (error instanceof LmsFileValidationError) {
    if (error.code === "TOO_LARGE") {
      return NextResponse.json(
        { error: "حجم فایل بیشتر از ۵۰ مگابایت است." },
        { status: 413 },
      );
    }
    if (error.code === "EMPTY") {
      return NextResponse.json(
        { error: "فایل انتخاب‌شده خالی است." },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: "فرمت یا نام فایل پشتیبانی نمی‌شود." },
      { status: 415 },
    );
  }
  return NextResponse.json(
    { error: "بارگذاری فایل انجام نشد. لطفاً دوباره تلاش کنید." },
    { status: 500 },
  );
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ taskId: string }> },
) {
  try {
    const { taskId } = await params;
    await assertTaskAccess(taskId);
    return NextResponse.json({ files: await getTaskFiles(taskId) });
  } catch {
    return NextResponse.json({ error: "دسترسی مجاز نیست." }, { status: 403 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ taskId: string }> },
) {
  let staged: StagedPrivateLmsFile | null = null;
  let finalized = false;
  const client = await db.connect().catch(() => null);
  if (!client) return safeUploadError(null);

  try {
    const { taskId } = await params;
    const { session } = await assertTaskAccess(taskId);
    if (session.role !== "admin" && session.role !== "teacher") {
      return NextResponse.json(
        { error: "دسترسی مجاز نیست." },
        { status: 403 },
      );
    }

    const formData = await req.formData();
    const fileValue = formData.get("file");
    if (!(fileValue instanceof File)) {
      return NextResponse.json(
        { error: "فایلی انتخاب نشده است." },
        { status: 400 },
      );
    }
    const file = await validateLmsAssignmentFile(fileValue);
    staged = await stagePrivateLmsFile(file, "task-files");

    await client.query("BEGIN");
    const inserted = await client.query<{
      id: string;
      created_at: string;
    }>(
      `INSERT INTO lms_task_files (
         task_id, storage_key, original_name, mime_type, size_bytes, uploaded_by
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, created_at::text`,
      [
        taskId,
        staged.storageKey,
        file.originalName,
        file.mimeType,
        file.sizeBytes,
        session.user_id,
      ],
    );
    await finalizeStagedPrivateLmsFile(staged);
    finalized = true;
    await client.query("COMMIT");

    return NextResponse.json({
      file: {
        id: inserted.rows[0].id,
        task_id: taskId,
        original_name: file.originalName,
        mime_type: file.mimeType,
        size_bytes: file.sizeBytes,
        created_at: inserted.rows[0].created_at,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    await cleanupPrivateLmsFile(
      finalized ? staged?.finalPath ?? null : staged?.tempPath ?? null,
    );
    console.error("lms_task_file_upload_failed", {
      operation: "task_file_upload",
      reason:
        error instanceof LmsFileValidationError
          ? error.code
          : "storage_or_database",
    });
    return safeUploadError(error);
  } finally {
    client.release();
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ taskId: string }> },
) {
  const client = await db.connect().catch(() => null);
  if (!client) {
    return NextResponse.json(
      { error: "حذف فایل انجام نشد. لطفاً دوباره تلاش کنید." },
      { status: 500 },
    );
  }
  let quarantined: Awaited<ReturnType<typeof quarantinePrivateLmsFile>> | null =
    null;
  try {
    const { taskId } = await params;
    const { session } = await assertTaskAccess(taskId);
    if (session.role !== "admin" && session.role !== "teacher") {
      return NextResponse.json(
        { error: "دسترسی مجاز نیست." },
        { status: 403 },
      );
    }
    const fileId = req.nextUrl.searchParams.get("fileId");
    if (!fileId) {
      return NextResponse.json(
        { error: "شناسه فایل معتبر نیست." },
        { status: 400 },
      );
    }

    const existing = await client.query<{ storage_key: string }>(
      `SELECT storage_key
         FROM lms_task_files
        WHERE id = $1 AND task_id = $2`,
      [fileId, taskId],
    );
    const row = existing.rows[0];
    if (!row) {
      return NextResponse.json(
        { error: "فایل یافت نشد." },
        { status: 404 },
      );
    }
    const filePath = resolvePrivateLmsStorageKey(row.storage_key);
    if (!filePath) {
      console.error("lms_task_file_delete_invalid_key", { taskId, fileId });
      return NextResponse.json(
        { error: "حذف فایل کامل نشد. لطفاً با پشتیبانی تماس بگیرید." },
        { status: 500 },
      );
    }
    quarantined = await quarantinePrivateLmsFile(filePath);
    await client.query("BEGIN");
    const deleted = await client.query(
      `DELETE FROM lms_task_files WHERE id = $1 AND task_id = $2`,
      [fileId, taskId],
    );
    if (deleted.rowCount !== 1) {
      throw new Error("task_file_delete_race");
    }
    await client.query("COMMIT");
    try {
      await deleteQuarantinedPrivateLmsFile(quarantined);
    } catch {
      console.error("lms_task_file_quarantine_cleanup_failed", {
        taskId,
        fileId,
      });
      return NextResponse.json(
        { error: "حذف فایل در صف پاک‌سازی قرار گرفت." },
        { status: 500 },
      );
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    if (quarantined) {
      await restoreQuarantinedPrivateLmsFile(quarantined).catch(
        (restoreError) => {
          console.error("lms_task_file_restore_failed", {
            reason: restoreError instanceof Error ? restoreError.name : "unknown",
          });
        },
      );
    }
    console.error("lms_task_file_delete_failed", {
      reason: error instanceof Error ? error.name : "unknown",
    });
    return NextResponse.json(
      { error: "حذف فایل انجام نشد. لطفاً دوباره تلاش کنید." },
      { status: 500 },
    );
  } finally {
    client.release();
  }
}
