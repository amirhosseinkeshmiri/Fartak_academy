"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";

export type AssignMentorResult = {
  assignment_id?: string;
  error?: string;
  status: number;
};

export async function assignMentorToStudent(
  mentorId: string,
  studentId: string,
  courseId: string
): Promise<AssignMentorResult> {
  const session = await requireAdmin();

  // Reject an invalid student/course pair before changing the selected
  // account's role.
  const enrollCheck = await db.query(
    `SELECT 1 FROM lms_enrollments WHERE user_id = $1 AND course_id = $2 LIMIT 1`,
    [studentId, courseId]
  );
  if (enrollCheck.rowCount === 0) {
    return { error: "Student is not enrolled in this course", status: 400 };
  }

  // Verify the selected account exists, then promote it to mentor when needed.
  // The platform has a single role column, so admin accounts are left unchanged.
  const mentorCheck = await db.query<{ role: string }>(
    `SELECT role FROM users WHERE id = $1 LIMIT 1`,
    [mentorId]
  );
  const mentorRole = mentorCheck.rows[0]?.role;
  if (!mentorRole) {
    return { error: "Target user not found", status: 400 };
  }
  if (mentorRole !== "mentor" && mentorRole !== "admin") {
    await db.query(`UPDATE users SET role = 'mentor' WHERE id = $1`, [mentorId]);
  }

  try {
    const result = await db.query<{ id: string }>(
      `INSERT INTO lms_mentor_student_assignments
             (mentor_id, student_id, course_id, assigned_by)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (student_id, course_id)
         DO UPDATE SET mentor_id   = EXCLUDED.mentor_id,
                       assigned_by = EXCLUDED.assigned_by,
                       assigned_at = NOW()
       RETURNING id`,
      [mentorId, studentId, courseId, session.user_id]
    );

    return { assignment_id: result.rows[0].id, status: 200 };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unknown error",
      status: 500,
    };
  }
}
