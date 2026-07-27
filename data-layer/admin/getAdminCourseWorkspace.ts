import "server-only";

import { cache } from "react";
import { requireAdmin } from "@/utils/authGuard";
import { db } from "@/utils/db";

export type CourseWorkspaceWarningCode =
  | "EDUCATIONAL_COURSE_NOT_LINKED"
  | "EDUCATIONAL_COURSE_DRAFT"
  | "EDUCATIONAL_COURSE_ARCHIVED"
  | "NO_CONTENT"
  | "NO_EDUCATIONAL_ACCESS"
  | "NO_TEACHING_TEAM";

export type AdminCourseWorkspace = {
  identity: {
    commerceCourseId: string;
    educationalCourseId: string | null;
    title: string;
    pageAddress: string;
  };
  commerce: {
    status: string;
    price: number;
    enrollmentCount: number;
    displayedInstructor: string | null;
    publicStudentCount: number;
  };
  education: {
    status: string | null;
    pageAddress: string | null;
    accessCount: number;
    chapterCount: number;
    lessonCount: number;
    resourceCount: number;
    assignmentCount: number;
    submissionCount: number;
    pendingSubmissionCount: number;
    gradedSubmissionCount: number;
  };
  team: {
    chapterTeacherCount: number;
    mentorCount: number;
    mentorStudentCount: number;
    mentorContact: string | null;
  };
  warnings: Array<{
    code: CourseWorkspaceWarningCode;
    message: string;
  }>;
};

type WorkspaceRow = {
  commerce_course_id: string;
  educational_course_id: string | null;
  title: string;
  page_address: string;
  commerce_status: string;
  commerce_price: number;
  commerce_enrollment_count: number;
  displayed_instructor: string | null;
  public_student_count: number;
  education_status: string | null;
  education_page_address: string | null;
  education_access_count: number;
  chapter_count: number;
  lesson_count: number;
  resource_count: number;
  assignment_count: number;
  submission_count: number;
  pending_submission_count: number;
  graded_submission_count: number;
  chapter_teacher_count: number;
  mentor_count: number;
  mentor_student_count: number;
  mentor_contact: string | null;
};

export type CourseWorkspaceRecentStudent = {
  source: "purchase" | "education";
  userId: string;
  name: string;
  phone: string;
  occurredAt: string;
};

function workspaceWarnings(row: WorkspaceRow): AdminCourseWorkspace["warnings"] {
  const warnings: AdminCourseWorkspace["warnings"] = [];
  if (!row.educational_course_id) {
    warnings.push({
      code: "EDUCATIONAL_COURSE_NOT_LINKED",
      message:
        "برای این دوره فروش هنوز دوره آموزشی مرتبط ثبت نشده است. امکانات محتوا، پیشرفت و تکلیف تا زمان ایجاد ارتباط در دسترس نیست.",
    });
    return warnings;
  }
  if (row.education_status === "draft") {
    warnings.push({
      code: "EDUCATIONAL_COURSE_DRAFT",
      message: "دوره آموزشی مرتبط هنوز در وضعیت پیش‌نویس است.",
    });
  }
  if (row.education_status === "archived") {
    warnings.push({
      code: "EDUCATIONAL_COURSE_ARCHIVED",
      message: "دوره آموزشی مرتبط بایگانی شده است.",
    });
  }
  if (row.chapter_count === 0) {
    warnings.push({
      code: "NO_CONTENT",
      message: "هنوز فصلی برای دوره آموزشی ایجاد نشده است.",
    });
  }
  if (row.education_access_count === 0) {
    warnings.push({
      code: "NO_EDUCATIONAL_ACCESS",
      message: "هنوز هیچ دانشجویی دسترسی آموزشی ندارد.",
    });
  }
  if (row.chapter_teacher_count === 0 && !row.mentor_contact) {
    warnings.push({
      code: "NO_TEACHING_TEAM",
      message: "تیم آموزشی این دوره هنوز کامل نشده است.",
    });
  }
  return warnings;
}

export const getAdminCourseWorkspace = cache(
  async (commerceCourseId: string): Promise<AdminCourseWorkspace | null> => {
    await requireAdmin();

    const result = await db.query<WorkspaceRow>(
      `SELECT
         c.id AS commerce_course_id,
         lc.id AS educational_course_id,
         c.title,
         c.href AS page_address,
         c.status AS commerce_status,
         c.price::float8 AS commerce_price,
         c.display_student_count::int AS public_student_count,
         NULLIF(TRIM(c.teacher), '') AS displayed_instructor,
         (SELECT COUNT(*)::int FROM enrollments e WHERE e.course_id = c.id)
           AS commerce_enrollment_count,
         lc.status AS education_status,
         lc.slug AS education_page_address,
         CASE WHEN lc.id IS NULL THEN 0 ELSE
           (SELECT COUNT(*)::int FROM lms_enrollments le WHERE le.course_id = lc.id)
         END AS education_access_count,
         CASE WHEN lc.id IS NULL THEN 0 ELSE
           (SELECT COUNT(*)::int FROM lms_chapters ch WHERE ch.course_id = lc.id)
         END AS chapter_count,
         CASE WHEN lc.id IS NULL THEN 0 ELSE
           (SELECT COUNT(*)::int
              FROM lms_lessons lesson
              JOIN lms_chapters ch ON ch.id = lesson.chapter_id
             WHERE ch.course_id = lc.id)
         END AS lesson_count,
         CASE WHEN lc.id IS NULL THEN 0 ELSE
           (SELECT COUNT(*)::int
              FROM lms_chapter_files resource
              JOIN lms_chapters ch ON ch.id = resource.chapter_id
             WHERE ch.course_id = lc.id)
         END AS resource_count,
         CASE WHEN lc.id IS NULL THEN 0 ELSE
           (SELECT COUNT(*)::int
              FROM lms_tasks task
              JOIN lms_chapters ch ON ch.id = task.chapter_id
             WHERE ch.course_id = lc.id)
         END AS assignment_count,
         CASE WHEN lc.id IS NULL THEN 0 ELSE
           (SELECT COUNT(*)::int
              FROM lms_task_submissions submission
              JOIN lms_tasks task ON task.id = submission.task_id
              JOIN lms_chapters ch ON ch.id = task.chapter_id
             WHERE ch.course_id = lc.id)
         END AS submission_count,
         CASE WHEN lc.id IS NULL THEN 0 ELSE
           (SELECT COUNT(*)::int
              FROM lms_task_submissions submission
              JOIN lms_tasks task ON task.id = submission.task_id
              JOIN lms_chapters ch ON ch.id = task.chapter_id
             WHERE ch.course_id = lc.id
               AND submission.status IN ('submitted', 'reviewing'))
         END AS pending_submission_count,
         CASE WHEN lc.id IS NULL THEN 0 ELSE
           (SELECT COUNT(*)::int
              FROM lms_task_submissions submission
              JOIN lms_tasks task ON task.id = submission.task_id
              JOIN lms_chapters ch ON ch.id = task.chapter_id
             WHERE ch.course_id = lc.id
               AND submission.status = 'graded')
         END AS graded_submission_count,
         CASE WHEN lc.id IS NULL THEN 0 ELSE
           (SELECT COUNT(DISTINCT tca.teacher_id)::int
              FROM lms_teacher_chapter_assignments tca
              JOIN lms_chapters ch ON ch.id = tca.chapter_id
             WHERE ch.course_id = lc.id)
         END AS chapter_teacher_count,
         CASE WHEN lc.id IS NULL THEN 0 ELSE
           (SELECT COUNT(DISTINCT msa.mentor_id)::int
              FROM lms_mentor_student_assignments msa
             WHERE msa.course_id = lc.id)
         END AS mentor_count,
         CASE WHEN lc.id IS NULL THEN 0 ELSE
           (SELECT COUNT(*)::int
              FROM lms_mentor_student_assignments msa
             WHERE msa.course_id = lc.id)
         END AS mentor_student_count,
         (
           SELECT COALESCE(
             NULLIF(TRIM(COALESCE(ui.first_name, '') || ' ' || COALESCE(ui.last_name, '')), ''),
             u.phone
           )
             FROM lms_course_teacher_assignments cta
             JOIN users u ON u.id = cta.teacher_id
        LEFT JOIN users_info ui ON ui.user_id = u.id
            WHERE cta.course_id = lc.id
            LIMIT 1
         ) AS mentor_contact
       FROM courses c
  LEFT JOIN lms_courses lc ON lc.commerce_course_id = c.id
      WHERE c.id = $1
      LIMIT 1`,
      [commerceCourseId],
    );

    const row = result.rows[0];
    if (!row) return null;

    return {
      identity: {
        commerceCourseId: row.commerce_course_id,
        educationalCourseId: row.educational_course_id,
        title: row.title,
        pageAddress: row.page_address,
      },
      commerce: {
        status: row.commerce_status,
        price: row.commerce_price,
        enrollmentCount: row.commerce_enrollment_count,
        displayedInstructor: row.displayed_instructor,
        publicStudentCount: row.public_student_count,
      },
      education: {
        status: row.education_status,
        pageAddress: row.education_page_address,
        accessCount: row.education_access_count,
        chapterCount: row.chapter_count,
        lessonCount: row.lesson_count,
        resourceCount: row.resource_count,
        assignmentCount: row.assignment_count,
        submissionCount: row.submission_count,
        pendingSubmissionCount: row.pending_submission_count,
        gradedSubmissionCount: row.graded_submission_count,
      },
      team: {
        chapterTeacherCount: row.chapter_teacher_count,
        mentorCount: row.mentor_count,
        mentorStudentCount: row.mentor_student_count,
        mentorContact: row.mentor_contact,
      },
      warnings: workspaceWarnings(row),
    };
  },
);

export async function getCourseWorkspaceRecentStudents(
  workspace: AdminCourseWorkspace,
): Promise<CourseWorkspaceRecentStudent[]> {
  await requireAdmin();

  const [purchases, access] = await Promise.all([
    db.query<CourseWorkspaceRecentStudent>(
      `SELECT
         'purchase'::text AS source,
         u.id AS "userId",
         COALESCE(
           NULLIF(TRIM(COALESCE(ui.first_name, '') || ' ' || COALESCE(ui.last_name, '')), ''),
           u.phone
         ) AS name,
         u.phone,
         e.enrolled_at::text AS "occurredAt"
       FROM enrollments e
       JOIN users u ON u.id = e.user_id
  LEFT JOIN users_info ui ON ui.user_id = u.id
      WHERE e.course_id = $1
      ORDER BY e.enrolled_at DESC
      LIMIT 5`,
      [workspace.identity.commerceCourseId],
    ),
    workspace.identity.educationalCourseId
      ? db.query<CourseWorkspaceRecentStudent>(
          `SELECT
             'education'::text AS source,
             u.id AS "userId",
             COALESCE(
               NULLIF(TRIM(COALESCE(ui.first_name, '') || ' ' || COALESCE(ui.last_name, '')), ''),
               u.phone
             ) AS name,
             u.phone,
             le.enrolled_at::text AS "occurredAt"
           FROM lms_enrollments le
           JOIN users u ON u.id = le.user_id::uuid
      LEFT JOIN users_info ui ON ui.user_id = u.id
          WHERE le.course_id = $1
          ORDER BY le.enrolled_at DESC
          LIMIT 5`,
          [workspace.identity.educationalCourseId],
        )
      : Promise.resolve({ rows: [] as CourseWorkspaceRecentStudent[] }),
  ]);

  return [...purchases.rows, ...access.rows]
    .sort(
      (a, b) =>
        new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
    )
    .slice(0, 8);
}
