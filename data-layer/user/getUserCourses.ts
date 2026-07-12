"use server";

import { db } from "@/utils/db";
import { getSession } from "./getSession";

export type UserCourse = {
  id: string;
  progress: string;
  enrolled_at: string;
  courses: {
    id: string;
    title: string;
    thumbnail_url: string | null;
    teacher: string;
    duration: number;
    href: string;
    status: string;
    spot_license: string;
  };
};

export async function getUserCourses(): Promise<UserCourse[]> {
  const session = await getSession();
  if (!session) return [];

  try {
    const result = await db.query(
      `
      SELECT
        e.id,
        e.progress,
        e.enrolled_at,
        json_build_object(
          'id', c.id,
          'title', c.title,
          'thumbnail_url', c.thumbnail_url,
          'teacher', c.teacher,
          'duration', c.duration,
          'href', c.href,
          'status', c.status,
          'spot_license', c.spot_license
        ) AS courses
      FROM enrollments e
      JOIN courses c ON c.id = e.course_id
      WHERE e.user_id = $1
      `,
      [session.user_id]
    );

    return result.rows;
  } catch {
    return [];
  }
}
