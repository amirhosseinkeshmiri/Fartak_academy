"use server";

import { cache } from "react";
import { db } from "@/utils/db";

export type StudentChapterWorkspaceSummary = {
  id: string;
  title: string;
  description: string | null;
  order_index: number;
  lesson_count: number;
  completed_lesson_count: number;
  file_count: number;
  task_count: number;
  submitted_task_count: number;
  returned_task_count: number;
  teacher_id: string | null;
  teacher_name: string | null;
  teacher_phone: string | null;
};

export type StudentMentorSummary = {
  mentor_id: string;
  mentor_name: string;
  mentor_phone: string;
  chat_session_id: string | null;
};

export type StudentCourseWorkspace = {
  chapters: StudentChapterWorkspaceSummary[];
  mentor: StudentMentorSummary | null;
};

export const getStudentCourseWorkspace = cache(
  async (
    courseId: string,
    studentId: string,
  ): Promise<StudentCourseWorkspace> => {
    const [chaptersResult, mentorResult] = await Promise.all([
      db.query<StudentChapterWorkspaceSummary>(
        `SELECT
           chapter.id,
           chapter.title,
           chapter.description,
           chapter.order_index,
           COALESCE(lesson_stats.lesson_count, 0)::int AS lesson_count,
           COALESCE(lesson_stats.completed_lesson_count, 0)::int
             AS completed_lesson_count,
           COALESCE(file_stats.file_count, 0)::int AS file_count,
           COALESCE(task_stats.task_count, 0)::int AS task_count,
           COALESCE(task_stats.submitted_task_count, 0)::int
             AS submitted_task_count,
           COALESCE(task_stats.returned_task_count, 0)::int
             AS returned_task_count,
           teacher_assignment.teacher_id,
           CASE
             WHEN teacher.id IS NULL THEN NULL
             ELSE COALESCE(
               NULLIF(
                 TRIM(
                   COALESCE(teacher_info.first_name, '') || ' ' ||
                   COALESCE(teacher_info.last_name, '')
                 ),
                 ''
               ),
               teacher.phone
             )
           END AS teacher_name,
           teacher.phone AS teacher_phone
         FROM lms_chapters chapter
         LEFT JOIN LATERAL (
           SELECT
             COUNT(lesson.id)::int AS lesson_count,
             COUNT(progress.id)::int AS completed_lesson_count
           FROM lms_lessons lesson
           LEFT JOIN lms_progress progress
             ON progress.lesson_id = lesson.id
            AND progress.user_id = $2
           WHERE lesson.chapter_id = chapter.id
         ) lesson_stats ON TRUE
         LEFT JOIN LATERAL (
           SELECT COUNT(chapter_file.id)::int AS file_count
           FROM lms_chapter_files chapter_file
           WHERE chapter_file.chapter_id = chapter.id
         ) file_stats ON TRUE
         LEFT JOIN LATERAL (
           SELECT
             COUNT(task.id)::int AS task_count,
             COUNT(submission.id)::int AS submitted_task_count,
             COUNT(submission.id) FILTER (
               WHERE submission.status = 'returned'
             )::int AS returned_task_count
           FROM lms_tasks task
           LEFT JOIN lms_task_submissions submission
             ON submission.task_id = task.id
            AND submission.student_id = $2
           WHERE task.chapter_id = chapter.id
         ) task_stats ON TRUE
         LEFT JOIN lms_teacher_chapter_assignments teacher_assignment
           ON teacher_assignment.chapter_id = chapter.id
         LEFT JOIN users teacher
           ON teacher.id = teacher_assignment.teacher_id
         LEFT JOIN users_info teacher_info
           ON teacher_info.user_id = teacher.id
         WHERE chapter.course_id = $1
         ORDER BY chapter.order_index ASC, chapter.created_at ASC`,
        [courseId, studentId],
      ),
      db.query<StudentMentorSummary>(
        `SELECT
           assignment.mentor_id,
           COALESCE(
             NULLIF(
               TRIM(
                 COALESCE(mentor_info.first_name, '') || ' ' ||
                 COALESCE(mentor_info.last_name, '')
               ),
               ''
             ),
             mentor.phone
           ) AS mentor_name,
           mentor.phone AS mentor_phone,
           chat.id AS chat_session_id
         FROM lms_mentor_student_assignments assignment
         JOIN users mentor ON mentor.id = assignment.mentor_id
         LEFT JOIN users_info mentor_info ON mentor_info.user_id = mentor.id
         LEFT JOIN lms_chat_sessions chat
           ON chat.mentor_id = assignment.mentor_id
          AND chat.student_id = assignment.student_id
          AND chat.course_id = assignment.course_id
          AND chat.conversation_type = 'mentor_student'
         WHERE assignment.student_id = $1
           AND assignment.course_id = $2
         LIMIT 1`,
        [studentId, courseId],
      ),
    ]);

    return {
      chapters: chaptersResult.rows,
      mentor: mentorResult.rows[0] ?? null,
    };
  },
);
