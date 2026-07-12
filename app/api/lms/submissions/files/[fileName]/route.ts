import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { db } from "@/utils/db";
import { requireAuth } from "@/utils/authGuard";
import {
  privateFileResponse,
  privateLmsStoragePath,
  resolvePrivateLmsFile,
} from "@/utils/lmsPrivateStorage";

type SubmissionFileRow = {
  student_id: string;
  course_id: string;
  chapter_id: string;
};

async function canAccessSubmissionFile(
  userId: string,
  role: string,
  fileUrl: string
): Promise<boolean> {
  const submissionResult = await db.query<SubmissionFileRow>(
    `SELECT s.student_id, ch.course_id, ch.id AS chapter_id
       FROM lms_task_submissions s
       JOIN lms_tasks t ON t.id = s.task_id
       JOIN lms_chapters ch ON ch.id = t.chapter_id
      WHERE s.file_url = $1
      LIMIT 1`,
    [fileUrl]
  );

  const submission = submissionResult.rows[0];
  if (!submission) return false;

  if (role === "admin") return true;
  if (role === "user") return submission.student_id === userId;

  if (role === "teacher") {
    const teacherResult = await db.query(
      `SELECT 1 FROM lms_teacher_chapter_assignments
        WHERE teacher_id = $1 AND chapter_id = $2
        LIMIT 1`,
      [userId, submission.chapter_id]
    );
    return Boolean(teacherResult.rowCount);
  }

  if (role === "mentor") {
    const mentorResult = await db.query(
      `SELECT 1 FROM lms_mentor_student_assignments
        WHERE mentor_id = $1 AND student_id = $2 AND course_id = $3
        LIMIT 1`,
      [userId, submission.student_id, submission.course_id]
    );
    return Boolean(mentorResult.rowCount);
  }

  return false;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ fileName: string }> }
) {
  try {
    const { fileName } = await params;
    const session = await requireAuth();
    const fileUrl = `/api/lms/submissions/files/${fileName}`;

    const allowed = await canAccessSubmissionFile(session.user_id, session.role, fileUrl);
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const baseDir = privateLmsStoragePath("submissions");
    const resolved = resolvePrivateLmsFile(baseDir, fileName);
    if (!resolved) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const buffer = await readFile(resolved);
    return privateFileResponse(buffer, fileName);
  } catch (error) {
    const message = error instanceof Error ? error.message : "File not found";
    const status = message.includes("Unauthorized") ? 401 : 404;
    return NextResponse.json({ error: message }, { status });
  }
}
