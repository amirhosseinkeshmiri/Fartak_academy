"use server";

import { db } from "@/utils/db";
import { requireAuth } from "@/utils/authGuard";
import { assertLmsAccess } from "@/utils/lmsRbac";

export type MarkProgressResult = { completed: boolean; error?: string };

export async function markLessonComplete(
  lessonId: string,
  markDone: boolean
): Promise<MarkProgressResult> {
  const session = await requireAuth();

  // Verify the lesson exists and get its course_id for the RBAC check.
  const lessonRow = await db.query<{ course_id: string }>(
    `SELECT ch.course_id
       FROM lms_lessons  l
       JOIN lms_chapters ch ON ch.id = l.chapter_id
      WHERE l.id = $1 LIMIT 1`,
    [lessonId]
  );
  const courseId = lessonRow.rows[0]?.course_id;
  if (!courseId) return { completed: false, error: "Lesson not found" };

  try {
    await assertLmsAccess(courseId);
  } catch (err) {
    return { completed: false, error: err instanceof Error ? err.message : "Forbidden" };
  }

  try {
    if (markDone) {
      await db.query(
        `INSERT INTO lms_progress (user_id, lesson_id)
         VALUES ($1, $2)
         ON CONFLICT (user_id, lesson_id) DO NOTHING`,
        [session.user_id, lessonId]
      );
      return { completed: true };
    } else {
      await db.query(
        `DELETE FROM lms_progress WHERE user_id = $1 AND lesson_id = $2`,
        [session.user_id, lessonId]
      );
      return { completed: false };
    }
  } catch (err) {
    return { completed: false, error: err instanceof Error ? err.message : "Unknown error" };
  }
}
