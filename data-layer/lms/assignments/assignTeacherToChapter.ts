"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";

export type AssignTeacherResult = {
  assignment_id?: string;
  error?: string;
  status: number;
};

export async function assignTeacherToChapter(
  teacherId: string,
  chapterId: string
): Promise<AssignTeacherResult> {
  const session = await requireAdmin();

  // Verify the user being assigned actually has the teacher role.
  const roleCheck = await db.query(
    `SELECT role FROM users WHERE id = $1 LIMIT 1`,
    [teacherId]
  );
  if (!roleCheck.rows[0] || roleCheck.rows[0].role !== "teacher") {
    return { error: "Target user does not have the teacher role", status: 400 };
  }

  try {
    const result = await db.query<{ id: string }>(
      `INSERT INTO lms_teacher_chapter_assignments (teacher_id, chapter_id, assigned_by)
       VALUES ($1, $2, $3)
       ON CONFLICT (chapter_id)
         DO UPDATE SET teacher_id = EXCLUDED.teacher_id,
                       assigned_by = EXCLUDED.assigned_by,
                       assigned_at = NOW()
       RETURNING id`,
      [teacherId, chapterId, session.user_id]
    );

    return { assignment_id: result.rows[0].id, status: 200 };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unknown error",
      status: 500,
    };
  }
}
