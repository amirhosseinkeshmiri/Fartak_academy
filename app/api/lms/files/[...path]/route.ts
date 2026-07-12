import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { getSession } from "@/data-layer/user/getSession";
import { db } from "@/utils/db";
import {
  privateFileResponse,
  privateLmsStoragePath,
  resolvePrivateLmsFile,
} from "@/utils/lmsPrivateStorage";

const FILES_BASE   = privateLmsStoragePath("files");

// GET /api/lms/files/[filename] — authenticated download for chapter files.
// Verifies enrollment (or privileged role) before serving file bytes.
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { path: segments } = await params;
  const filename = segments.join("/");

  // Path traversal guard — must stay within FILES_BASE.
  const resolved = resolvePrivateLmsFile(FILES_BASE, filename);
  if (!resolved) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fileRow = await db.query<{ course_id: string; chapter_id: string }>(
    `SELECT ch.course_id, ch.id AS chapter_id
       FROM lms_chapter_files f
       JOIN lms_chapters      ch ON ch.id = f.chapter_id
      WHERE f.url = $1 LIMIT 1`,
    [`/lms/files/${filename}`]
  );
  const file = fileRow.rows[0];
  if (!file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  if (session.role !== "admin") {
    let allowed = false;
    const enrollRow = await db.query(
      `SELECT 1 FROM lms_enrollments WHERE user_id = $1 AND course_id = $2 LIMIT 1`,
      [session.user_id, file.course_id]
    );
    allowed = Boolean(enrollRow.rowCount);

    if (!allowed && session.role === "teacher") {
      const teacherRow = await db.query(
        `SELECT 1 FROM lms_teacher_chapter_assignments
          WHERE teacher_id = $1 AND chapter_id = $2
          LIMIT 1`,
        [session.user_id, file.chapter_id]
      );
      allowed = Boolean(teacherRow.rowCount);
    }

    if (!allowed && session.role === "mentor") {
      const mentorRow = await db.query(
        `SELECT 1 FROM lms_mentor_student_assignments
          WHERE mentor_id = $1 AND course_id = $2
          LIMIT 1`,
        [session.user_id, file.course_id]
      );
      allowed = Boolean(mentorRow.rowCount);
    }

    if (!allowed) {
      return NextResponse.json({ error: "Forbidden: not enrolled" }, { status: 403 });
    }
  }

  try {
    const buffer = await readFile(resolved);
    return privateFileResponse(buffer, segments.at(-1) ?? filename);
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
