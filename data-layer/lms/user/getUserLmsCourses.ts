"use server";

import { db } from "@/utils/db";
import { getSession } from "@/data-layer/user/getSession";

export type UserLmsCourse = {
  enrollment_id: string;
  course_id: string;
  slug: string;
  title: string;
  title_en: string | null;
  image: string | null;
  instructor_name: string | null;
  enrolled_at: string;
  total_lessons: number;
  completed_lessons: number;
};

export async function getUserLmsCourses(): Promise<UserLmsCourse[]> {
  const session = await getSession();
  if (!session) return [];

  try {
    const result = await db.query<UserLmsCourse>(
      `SELECT
          e.id       AS enrollment_id,
          c.id       AS course_id,
          c.slug,
          c.title,
          c.title_en,
          c.image,
          c.instructor_name,
          e.enrolled_at,
          COALESCE(lesson_counts.total, 0)::int    AS total_lessons,
          COALESCE(done_counts.completed, 0)::int  AS completed_lessons
       FROM lms_enrollments e
       JOIN lms_courses c ON c.id = e.course_id
       LEFT JOIN LATERAL (
         SELECT COUNT(l.id) AS total
           FROM lms_chapters ch
           JOIN lms_lessons l ON l.chapter_id = ch.id
          WHERE ch.course_id = c.id
       ) lesson_counts ON true
       LEFT JOIN LATERAL (
         SELECT COUNT(p.id) AS completed
           FROM lms_chapters ch
           JOIN lms_lessons l ON l.chapter_id = ch.id
           JOIN lms_progress p ON p.lesson_id = l.id AND p.user_id = $1
          WHERE ch.course_id = c.id
       ) done_counts ON true
       WHERE e.user_id = $1
       ORDER BY e.enrolled_at DESC`,
      [session.user_id]
    );
    return result.rows;
  } catch {
    return [];
  }
}
