"use server";

import { db } from "@/utils/db";
import { requireMentor } from "@/utils/authGuard";

export type MentorStudent = {
  assignment_id: string;
  student_id: string;
  course_id: string;
  course_title: string;
  course_slug: string;
  assigned_at: string;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
};

export async function getMentorStudents(courseId?: string): Promise<MentorStudent[]> {
  const session = await requireMentor();

  const params: (string | undefined)[] = [session.user_id];
  let courseFilter = "";
  if (courseId) {
    params.push(courseId);
    courseFilter = `AND msa.course_id = $${params.length}`;
  }

  const result = await db.query<MentorStudent>(
    `SELECT msa.id AS assignment_id,
            msa.student_id,
            msa.course_id,
            lc.title AS course_title,
            lc.slug  AS course_slug,
            msa.assigned_at,
            ui.first_name,
            ui.last_name,
            u.phone
       FROM lms_mentor_student_assignments msa
       JOIN lms_courses  lc ON lc.id = msa.course_id
       JOIN users        u  ON u.id  = msa.student_id::uuid
  LEFT JOIN users_info   ui ON ui.user_id = msa.student_id::uuid
      WHERE msa.mentor_id = $1
        ${courseFilter}
      ORDER BY lc.title, msa.assigned_at DESC`,
    params
  );

  return result.rows;
}
