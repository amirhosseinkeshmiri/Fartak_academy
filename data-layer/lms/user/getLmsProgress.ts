"use server";

import { db } from "@/utils/db";
import { getSession } from "@/data-layer/user/getSession";

// Returns the set of completed lesson IDs for the current user within a course.
export async function getLmsProgress(courseId: string): Promise<Set<string>> {
  const session = await getSession();
  if (!session) return new Set();

  try {
    const result = await db.query<{ lesson_id: string }>(
      `SELECT p.lesson_id
         FROM lms_progress p
         JOIN lms_lessons  l  ON l.id  = p.lesson_id
         JOIN lms_chapters ch ON ch.id = l.chapter_id
        WHERE p.user_id = $1 AND ch.course_id = $2`,
      [session.user_id, courseId]
    );
    return new Set(result.rows.map((r) => r.lesson_id));
  } catch {
    return new Set();
  }
}
