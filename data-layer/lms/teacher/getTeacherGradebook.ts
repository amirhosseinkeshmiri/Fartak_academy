"use server";

import { db } from "@/utils/db";
import { requireTeacher } from "@/utils/authGuard";
import { getTeacherAssignedChapter } from "@/utils/lmsRbac";

export type GradebookTask = {
  id: string;
  title: string;
  max_score: number;
};

export type GradebookStudent = {
  student_id: string;
  student_name: string;
  student_phone: string;
  scores: Record<string, {
    submission_id: string | null;
    score: number | null;
    status: string | null;
    latest_revision_number: number | null;
    has_feedback: boolean;
  }>;
};

export type Gradebook = {
  tasks: GradebookTask[];
  students: GradebookStudent[];
  course_id: string;
};

export async function getTeacherGradebook(chapterId: string): Promise<Gradebook> {
  const { user_id } = await requireTeacher();

  // Verify teacher owns this chapter
  const assigned = await getTeacherAssignedChapter(user_id, chapterId);
  if (!assigned) throw new Error("Forbidden");
  const course_id = assigned.courseId;

  const [tasksR, enrolledR] = await Promise.all([
    db.query<GradebookTask>(
      `SELECT id, title, max_score FROM lms_tasks WHERE chapter_id = $1 ORDER BY created_at`,
      [chapterId]
    ),
    db.query<{ student_id: string; student_name: string; student_phone: string }>(
      `SELECT
         e.user_id AS student_id,
         COALESCE(ui.first_name || ' ' || ui.last_name, u.phone) AS student_name,
         u.phone AS student_phone
       FROM lms_enrollments e
       JOIN users       u  ON u.id  = e.user_id::uuid
  LEFT JOIN users_info  ui ON ui.user_id = e.user_id::uuid
      WHERE e.course_id = $1
      ORDER BY student_name`,
      [course_id]
    ),
  ]);

  const tasks    = tasksR.rows;
  const enrolled = enrolledR.rows;

  if (tasks.length === 0 || enrolled.length === 0) {
    return { tasks, students: enrolled.map((s) => ({ ...s, scores: {} })), course_id };
  }

  // Bulk-load all submissions for these tasks + students
  const taskIds = tasks.map((t) => t.id);
  const subsR = await db.query<{
    submission_id: string;
    task_id: string;
    student_id: string;
    score: number | null;
    status: string;
    latest_revision_number: number | null;
    has_feedback: boolean;
  }>(
    `SELECT
       submission.id AS submission_id,
       submission.task_id,
       submission.student_id,
       submission.score,
       submission.status,
       latest.revision_number AS latest_revision_number,
       (submission.feedback IS NOT NULL AND submission.feedback <> '') AS has_feedback
       FROM lms_task_submissions submission
       LEFT JOIN LATERAL (
         SELECT revision_number
           FROM lms_task_submission_revisions revision
          WHERE revision.submission_id = submission.id
          ORDER BY revision.revision_number DESC
          LIMIT 1
       ) latest ON TRUE
      WHERE submission.task_id = ANY($1::uuid[])`,
    [taskIds]
  );

  const subMap: Record<string, Record<string, {
    submission_id: string;
    score: number | null;
    status: string;
    latest_revision_number: number | null;
    has_feedback: boolean;
  }>> = {};
  for (const row of subsR.rows) {
    if (!subMap[row.student_id]) subMap[row.student_id] = {};
    subMap[row.student_id][row.task_id] = {
      submission_id: row.submission_id,
      score:         row.score,
      status:        row.status,
      latest_revision_number: row.latest_revision_number,
      has_feedback: row.has_feedback,
    };
  }

  const students: GradebookStudent[] = enrolled.map((s) => ({
    student_id:    s.student_id,
    student_name:  s.student_name,
    student_phone: s.student_phone,
    scores: Object.fromEntries(
      tasks.map((t) => [
        t.id,
        subMap[s.student_id]?.[t.id] ?? {
          submission_id: null,
          score: null,
          status: null,
          latest_revision_number: null,
          has_feedback: false,
        },
      ])
    ),
  }));

  return { tasks, students, course_id };
}
