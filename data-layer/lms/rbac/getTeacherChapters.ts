"use server";

import { db } from "@/utils/db";
import { requireTeacher } from "@/utils/authGuard";
import { LmsChapter } from "@/features/lms/chapters/types/chapter";

export type TeacherChapterResult = {
  chapters: (LmsChapter & { course_title: string; course_slug: string })[];
  error?: string;
  status: number;
};

export async function getTeacherChapters(courseId?: string): Promise<TeacherChapterResult> {
  const session = await requireTeacher();

  try {
    const params: (string | undefined)[] = [session.user_id];
    let courseFilter = "";
    if (courseId) {
      params.push(courseId);
      courseFilter = `AND c.course_id = $${params.length}`;
    }

    const result = await db.query(
      `SELECT c.id, c.course_id, c.title, c.description, c.order_index,
              c.created_at, c.updated_at,
              lc.title AS course_title, lc.slug AS course_slug
         FROM lms_teacher_chapter_assignments tca
         JOIN lms_chapters c  ON c.id  = tca.chapter_id
         JOIN lms_courses  lc ON lc.id = c.course_id
        WHERE tca.teacher_id = $1
          ${courseFilter}
        ORDER BY lc.title, c.order_index ASC`,
      params
    );

    return { chapters: result.rows, status: 200 };
  } catch (error) {
    return {
      chapters: [],
      error: error instanceof Error ? error.message : "Unknown error",
      status: 500,
    };
  }
}
