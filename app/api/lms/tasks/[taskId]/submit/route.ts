import { NextResponse } from "next/server";
import { assertTaskAccess } from "@/utils/lmsRbac";
import { submitTaskRevision } from "@/data-layer/lms/tasks/submitTask";
import {
  cleanupPrivateLmsFile,
  LmsFileValidationError,
  stagePrivateLmsFile,
  validateLmsAssignmentFile,
  type StagedPrivateLmsFile,
} from "@/utils/lmsPrivateStorage";

function validationError(error: LmsFileValidationError) {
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
  if (error.code === "NAME_TOO_LONG" || error.code === "INVALID_NAME") {
    return NextResponse.json(
      { error: "نام فایل معتبر نیست." },
      { status: 400 },
    );
  }
  return NextResponse.json(
    { error: "فرمت فایل پشتیبانی نمی‌شود." },
    { status: 415 },
  );
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ taskId: string }> },
) {
  let staged: StagedPrivateLmsFile | null = null;
  try {
    const { taskId } = await params;
    const { session } = await assertTaskAccess(taskId);
    if (session.role !== "user") {
      return NextResponse.json(
        { error: "فقط دانشجو می‌تواند تکلیف ارسال کند." },
        { status: 403 },
      );
    }

    const formData = await req.formData();
    const contentValue = formData.get("content");
    const content =
      typeof contentValue === "string" ? contentValue.trim() || null : null;
    const fileValue = formData.get("file");
    const file =
      fileValue instanceof File && fileValue.size >= 0 ? fileValue : null;
    if (!content && !file) {
      return NextResponse.json(
        { error: "ارسال باید متن یا فایل داشته باشد." },
        { status: 400 },
      );
    }

    const validatedFile = file
      ? await validateLmsAssignmentFile(file)
      : null;
    staged = validatedFile
      ? await stagePrivateLmsFile(validatedFile, "submission-revisions")
      : null;

    const result = await submitTaskRevision({
      taskId,
      studentId: session.user_id,
      content,
      file: validatedFile,
      staged,
    });
    staged = null;
    return NextResponse.json(result);
  } catch (error) {
    if (staged) await cleanupPrivateLmsFile(staged.tempPath);
    if (error instanceof LmsFileValidationError) return validationError(error);
    console.error("lms_submission_failed", {
      operation: "create_revision",
      reason:
        error instanceof Error ? error.message.split(":")[0] : "unknown",
    });
    return NextResponse.json(
      { error: "امکان ثبت تکلیف وجود ندارد. لطفاً دوباره تلاش کنید." },
      { status: 500 },
    );
  }
}
