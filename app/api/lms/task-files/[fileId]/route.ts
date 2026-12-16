import { readFile } from "fs/promises";
import { NextResponse } from "next/server";
import { db } from "@/utils/db";
import { requireAuth } from "@/utils/authGuard";
import {
  privateFileResponse,
  resolvePrivateLmsStorageKey,
} from "@/utils/lmsPrivateStorage";

type TaskFileAccessRow = {
  storage_key: string;
  original_name: string;
  mime_type: string | null;
  course_id: string;
  chapter_id: string;
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ fileId: string }> },
) {
  try {
    const session = await requireAuth();
    const { fileId } = await params;
    const result = await db.query<TaskFileAccessRow>(
      `SELECT task_file.storage_key, task_file.original_name,
              task_file.mime_type, chapter.course_id,
              chapter.id AS chapter_id
         FROM lms_task_files task_file
         JOIN lms_tasks task ON task.id = task_file.task_id
         JOIN lms_chapters chapter ON chapter.id = task.chapter_id
        WHERE task_file.id = $1
        LIMIT 1`,
      [fileId],
    );
    const file = result.rows[0];
    if (!file) {
      return NextResponse.json({ error: "فایل یافت نشد." }, { status: 404 });
    }

    let allowed = session.role === "admin";
    if (session.role === "user") {
      const enrollment = await db.query(
        `SELECT 1 FROM lms_enrollments
          WHERE user_id = $1 AND course_id = $2 LIMIT 1`,
        [session.user_id, file.course_id],
      );
      allowed = Boolean(enrollment.rowCount);
    } else if (session.role === "teacher") {
      const assignment = await db.query(
        `SELECT 1 FROM lms_teacher_chapter_assignments
          WHERE teacher_id = $1 AND chapter_id = $2 LIMIT 1`,
        [session.user_id, file.chapter_id],
      );
      allowed = Boolean(assignment.rowCount);
    } else if (session.role === "mentor") {
      const assignment = await db.query(
        `SELECT 1 FROM lms_mentor_student_assignments
          WHERE mentor_id = $1 AND course_id = $2 LIMIT 1`,
        [session.user_id, file.course_id],
      );
      allowed = Boolean(assignment.rowCount);
    }
    if (!allowed) {
      return NextResponse.json(
        { error: "دسترسی مجاز نیست." },
        { status: 403 },
      );
    }

    const filePath = resolvePrivateLmsStorageKey(file.storage_key);
    if (!filePath) {
      return NextResponse.json({ error: "فایل یافت نشد." }, { status: 404 });
    }
    return privateFileResponse(
      await readFile(filePath),
      file.original_name,
      file.mime_type,
    );
  } catch {
    return NextResponse.json({ error: "فایل یافت نشد." }, { status: 404 });
  }
}
