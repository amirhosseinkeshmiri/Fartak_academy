import "server-only";

import { db } from "@/utils/db";
import { requireTeacher } from "@/utils/authGuard";
import type { LmsSubmission } from "@/data-layer/lms/tasks/getSubmissions";

export type TeacherSubmissionStatus =
  | "submitted"
  | "reviewing"
  | "returned"
  | "graded";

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
  status: TeacherSubmissionStatus;
  score: number | null;
  feedback: string | null;
  graded_by: string | null;
  submitted_at: string;
  graded_at: string | null;
  max_score: number;
  latest_revision_number: number | null;
  is_late: boolean;
};

export type TeacherSubmissionsPage = {
  items: PendingSubmissionRow[];
  page: number;
  pageSize: number;
  hasNext: boolean;
};

export async function getTeacherSubmissions(input: {
  status?: TeacherSubmissionStatus;
  page?: number;
  pageSize?: number;
} = {}): Promise<TeacherSubmissionsPage> {
  const { user_id } = await requireTeacher();
  const page = Math.max(1, Math.trunc(input.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.trunc(input.pageSize ?? 20)));
  const status = input.status;
  const params: Array<string | number> = [user_id];
  const statusClause = status
    ? (params.push(status), `AND submission.status = $${params.length}`)
    : "";
  params.push(pageSize + 1, (page - 1) * pageSize);

  const result = await db.query<PendingSubmissionRow>(
    `SELECT
       submission.id AS submission_id,
       submission.task_id,
       task.title AS task_title,
       chapter.id AS chapter_id,
       chapter.title AS chapter_title,
       course.title AS course_title,
       submission.student_id,
       COALESCE(
         NULLIF(TRIM(COALESCE(info.first_name, '') || ' ' || COALESCE(info.last_name, '')), ''),
         student.phone
       ) AS student_name,
       student.phone AS student_phone,
       submission.content,
       submission.file_url,
       submission.file_name,
       submission.status::text AS status,
       submission.score,
       submission.feedback,
       submission.graded_by,
       submission.submitted_at::text,
       submission.graded_at::text,
       task.max_score,
       latest.revision_number AS latest_revision_number,
       (
         task.due_date IS NOT NULL
         AND submission.submitted_at > task.due_date
       ) AS is_late
     FROM lms_teacher_chapter_assignments assignment
     JOIN lms_chapters chapter ON chapter.id = assignment.chapter_id
     JOIN lms_courses course ON course.id = chapter.course_id
     JOIN lms_tasks task ON task.chapter_id = chapter.id
     JOIN lms_task_submissions submission ON submission.task_id = task.id
     JOIN lms_enrollments enrollment
       ON enrollment.course_id = chapter.course_id
      AND enrollment.user_id = submission.student_id
     JOIN users student ON student.id = submission.student_id::uuid
     LEFT JOIN users_info info ON info.user_id = student.id
     LEFT JOIN LATERAL (
       SELECT revision_number
         FROM lms_task_submission_revisions revision
        WHERE revision.submission_id = submission.id
        ORDER BY revision.revision_number DESC
        LIMIT 1
     ) latest ON TRUE
     WHERE assignment.teacher_id = $1
       ${statusClause}
     ORDER BY
       CASE submission.status
         WHEN 'submitted' THEN 0
         WHEN 'reviewing' THEN 1
         WHEN 'returned' THEN 2
         ELSE 3
       END,
       submission.submitted_at DESC,
       submission.id
     LIMIT $${params.length - 1}
     OFFSET $${params.length}`,
    params,
  );
  return {
    items: result.rows.slice(0, pageSize),
    page,
    pageSize,
    hasNext: result.rows.length > pageSize,
  };
}

export async function getPendingSubmissions(): Promise<PendingSubmissionRow[]> {
  return (await getTeacherSubmissions({ pageSize: 20 })).items.filter(
    (submission) =>
      submission.status === "submitted" || submission.status === "reviewing",
  );
}

export function teacherSubmissionAsCurrent(
  row: PendingSubmissionRow,
): LmsSubmission {
  return {
    id: row.submission_id,
    task_id: row.task_id,
    student_id: row.student_id,
    student_name: row.student_name,
    student_phone: row.student_phone,
    content: row.content,
    file_url: row.file_url,
    file_name: row.file_name,
    status: row.status,
    score: row.score,
    feedback: row.feedback,
    graded_by: row.graded_by,
    submitted_at: row.submitted_at,
    graded_at: row.graded_at,
  };
}
