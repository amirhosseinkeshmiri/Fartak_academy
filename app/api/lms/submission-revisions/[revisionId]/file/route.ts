import { readFile } from "fs/promises";
import { NextResponse } from "next/server";
import { db } from "@/utils/db";
import { requireAuth } from "@/utils/authGuard";
import {
  privateFileResponse,
  resolvePrivateLmsStorageKey,
} from "@/utils/lmsPrivateStorage";

type RevisionFileRow = {
  storage_key: string | null;
  original_name: string | null;
  mime_type: string | null;
  student_id: string;
  course_id: string;
  chapter_id: string;
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ revisionId: string }> },
) {
  try {
    const session = await requireAuth();
    const { revisionId } = await params;
    const result = await db.query<RevisionFileRow>(
      `SELECT revision.storage_key, revision.original_name,
              revision.mime_type, submission.student_id,
              chapter.course_id, chapter.id AS chapter_id
         FROM lms_task_submission_revisions revision
         JOIN lms_task_submissions submission
           ON submission.id = revision.submission_id
         JOIN lms_tasks task ON task.id = submission.task_id
         JOIN lms_chapters chapter ON chapter.id = task.chapter_id
        WHERE revision.id = $1
        LIMIT 1`,
      [revisionId],
    );
    const revision = result.rows[0];
    if (!revision?.storage_key || !revision.original_name) {
      return NextResponse.json({ error: "فایل یافت نشد." }, { status: 404 });
    }

    let allowed = session.role === "admin";
    if (session.role === "user") {
      allowed = revision.student_id === session.user_id;
    } else if (session.role === "teacher") {
      const assignment = await db.query(
        `SELECT 1 FROM lms_teacher_chapter_assignments
          WHERE teacher_id = $1 AND chapter_id = $2 LIMIT 1`,
        [session.user_id, revision.chapter_id],
      );
      allowed = Boolean(assignment.rowCount);
    } else if (session.role === "mentor") {
      const assignment = await db.query(
        `SELECT 1 FROM lms_mentor_student_assignments
          WHERE mentor_id = $1 AND student_id = $2 AND course_id = $3
          LIMIT 1`,
        [session.user_id, revision.student_id, revision.course_id],
      );
      allowed = Boolean(assignment.rowCount);
    }
    if (!allowed) {
      return NextResponse.json(
        { error: "دسترسی مجاز نیست." },
        { status: 403 },
      );
    }

    const filePath = resolvePrivateLmsStorageKey(revision.storage_key);
    if (!filePath) {
      return NextResponse.json({ error: "فایل یافت نشد." }, { status: 404 });
    }
    return privateFileResponse(
      await readFile(filePath),
      revision.original_name,
      revision.mime_type,
    );
  } catch {
    return NextResponse.json({ error: "فایل یافت نشد." }, { status: 404 });
  }
}
