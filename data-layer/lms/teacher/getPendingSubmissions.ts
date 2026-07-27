"use server";

import { db } from "@/utils/db";
import { requireTeacher } from "@/utils/authGuard";

export type PendingSubmissionRow = {
  submission_id: string;
  task_id: string;
  task_title: string;
  chapter_id: string;
  chapter_title: string;
  course_title: string;
  student_id: string;
  student_name: string;
  student_phone: string;
  content: string | null;
  file_url: string | null;
  file_name: string | null;
  status: "submitted" | "reviewing";
  submitted_at: string;
  max_score: number;
};

export async function getPendingSubmissions(): Promise<PendingSubmissionRow[]> {
  const { user_id } = await requireTeacher();

  const r = await db.query<PendingSubmissionRow>(
    `SELECT
       s.id        AS submission_id,
       s.task_id,
       t.title     AS task_title,
       ch.id       AS chapter_id,
       ch.title    AS chapter_title,
       lc.title    AS course_title,
       s.student_id,
       COALESCE(ui.first_name || ' ' || ui.last_name, u.phone) AS student_name,
       u.phone     AS student_phone,
       s.content, s.file_url, s.file_name,
       s.status::text AS status,
       s.submitted_at::text, t.max_score
     FROM lms_task_submissions s
     JOIN lms_tasks    t  ON t.id  = s.task_id
     JOIN lms_chapters ch ON ch.id = t.chapter_id
     JOIN lms_courses  lc ON lc.id = ch.course_id
     JOIN lms_teacher_chapter_assignments tca
       ON tca.chapter_id = ch.id AND tca.teacher_id = $1
     JOIN users        u  ON u.id  = s.student_id::uuid
LEFT JOIN users_info   ui ON ui.user_id = s.student_id::uuid
    WHERE s.status IN ('submitted','reviewing')
    ORDER BY s.submitted_at ASC`,
    [user_id]
  );
  return r.rows;
}
