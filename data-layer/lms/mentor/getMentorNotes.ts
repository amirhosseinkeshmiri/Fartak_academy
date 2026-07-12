"use server";

import { db } from "@/utils/db";

export async function getMentorNote(
  mentorId: string,
  studentId: string
): Promise<{ content: string; updated_at: string } | null> {
  const r = await db.query<{ content: string; updated_at: string }>(
    `SELECT content, updated_at::text FROM lms_mentor_notes WHERE mentor_id = $1 AND student_id = $2`,
    [mentorId, studentId]
  );
  return r.rows[0] ?? null;
}

export async function saveMentorNote(
  mentorId: string,
  studentId: string,
  content: string
): Promise<void> {
  await db.query(
    `INSERT INTO lms_mentor_notes (mentor_id, student_id, content, updated_at)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (mentor_id, student_id) DO UPDATE
       SET content = EXCLUDED.content, updated_at = NOW()`,
    [mentorId, studentId, content]
  );
}
