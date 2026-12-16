import "server-only";

import { db } from "@/utils/db";

export async function getOwnedCourseIds(
  userId: string,
  courseIds: readonly string[],
): Promise<Set<string>> {
  if (courseIds.length === 0) return new Set();

  const result = await db.query<{ course_id: string }>(
    `SELECT DISTINCT course_id::text AS course_id
       FROM enrollments
      WHERE user_id = $1
        AND course_id::text = ANY($2::text[])`,
    [userId, courseIds],
  );

  return new Set(result.rows.map((row) => row.course_id));
}

export async function userHasCourse(
  userId: string,
  courseId: string,
): Promise<boolean> {
  const ownedCourseIds = await getOwnedCourseIds(userId, [courseId]);
  return ownedCourseIds.has(courseId);
}
