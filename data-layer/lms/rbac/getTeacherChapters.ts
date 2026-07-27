"use server";

import { db } from "@/utils/db";
import { requireTeacher } from "@/utils/authGuard";
import { LmsChapter } from "@/features/lms/chapters/types/chapter";

export type TeacherChapterResult = {
  chapters: (LmsChapter & {
    course_title: string;
    course_slug: string;
    lesson_count: number;
    task_count: number;
    student_count: number;
    pending_submission_count: number;
  })[];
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
              lc.title AS course_title, lc.slug AS course_slug,
              COUNT(DISTINCT lesson.id)::int AS lesson_count,
              COUNT(DISTINCT task.id)::int AS task_count,
              COUNT(DISTINCT enrollment.user_id)::int AS student_count,
              COUNT(DISTINCT submission.id) FILTER (
                WHERE submission.status IN ('submitted', 'reviewing')
              )::int AS pending_submission_count
         FROM lms_teacher_chapter_assignments tca
         JOIN lms_chapters c  ON c.id  = tca.chapter_id
         JOIN lms_courses  lc ON lc.id = c.course_id
    LEFT JOIN lms_lessons lesson ON lesson.chapter_id = c.id
    LEFT JOIN lms_tasks task ON task.chapter_id = c.id
    LEFT JOIN lms_enrollments enrollment ON enrollment.course_id = c.course_id
    LEFT JOIN lms_task_submissions submission ON submission.task_id = task.id
        WHERE tca.teacher_id = $1
          ${courseFilter}
        GROUP BY c.id, lc.id
        ORDER BY lc.title, c.order_index ASC`,
      params
    );

    return { chapters: result.rows, status: 200 };
  } catch {
    return {
      chapters: [],
      error: "دریافت فصل‌های تخصیص‌یافته انجام نشد.",
      status: 500,
    };
  }
}
