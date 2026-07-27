import { assignMentorToStudent } from "@/data-layer/lms/assignments/assignMentorToStudent";
import { requireAdmin } from "@/utils/authGuard";
import { db } from "@/utils/db";
import {
  MentorAssignmentForm,
  type MentorAssignmentState,
  type MentorCourseOption,
  type MentorStudentOption,
  type MentorUserOption,
} from "@/features/lms/admin/assignments/MentorAssignmentForm";
import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import {
  AdminEmptyState,
  AdminPage,
  AdminPageHeader,
  AdminTableContainer,
} from "@/features/admin/ui/AdminPage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | مدیریت منتورهای توانا" };

type AssignmentRow = {
  id: string;
  mentor_id: string;
  student_id: string;
  course_id: string;
  mentor_phone: string;
  mentor_first_name: string | null;
  mentor_last_name: string | null;
  student_phone: string;
  student_first_name: string | null;
  student_last_name: string | null;
  course_title: string;
  assigned_at: string;
};

function displayName(first: string | null, last: string | null, phone: string): string {
  return first || last ? `${first ?? ""} ${last ?? ""}`.trim() : phone;
}

async function assignMentorAction(
  previousState: MentorAssignmentState,
  formData: FormData,
): Promise<MentorAssignmentState> {
  "use server";
  void previousState;

  const mentorId = String(formData.get("mentorId") ?? "");
  const studentId = String(formData.get("studentId") ?? "");
  const courseId = String(formData.get("courseId") ?? "");

  if (!mentorId || !studentId || !courseId) {
    return {
      status: "error",
      message: "منتور، دوره و دانشجو را انتخاب کنید.",
    };
  }

  const result = await assignMentorToStudent(mentorId, studentId, courseId);
  if (result.error) {
    return {
      status: "error",
      message:
        result.status === 400
          ? "دانشجوی انتخاب‌شده برای این دوره دسترسی آموزشی ندارد."
          : "تخصیص منتور انجام نشد. لطفاً دوباره تلاش کنید.",
    };
  }
  revalidatePath("/admin/lms/assignments/mentor");
  return {
    status: "success",
    message: "منتور دانشجو با موفقیت ثبت شد.",
  };
}

export default async function MentorAssignmentsPage() {
  await requireAdmin();

  const [assignmentsResult, usersResult, studentsResult, coursesResult] = await Promise.all([
    db.query<AssignmentRow>(
      `SELECT msa.id, msa.mentor_id, msa.student_id, msa.course_id,
              mu.phone       AS mentor_phone,
              mui.first_name AS mentor_first_name,
              mui.last_name  AS mentor_last_name,
              su.phone       AS student_phone,
              sui.first_name AS student_first_name,
              sui.last_name  AS student_last_name,
              lc.title AS course_title,
              msa.assigned_at
         FROM lms_mentor_student_assignments msa
         JOIN users       mu  ON mu.id  = msa.mentor_id::uuid
    LEFT JOIN users_info  mui ON mui.user_id = msa.mentor_id::uuid
         JOIN users       su  ON su.id  = msa.student_id::uuid
    LEFT JOIN users_info  sui ON sui.user_id = msa.student_id::uuid
         JOIN lms_courses lc  ON lc.id = msa.course_id
        WHERE lc.program_key = 'tavana'
        ORDER BY lc.title, msa.assigned_at DESC`,
    ),
    db.query<MentorUserOption>(
      `SELECT u.id, u.phone, u.role, ui.first_name, ui.last_name
         FROM users u
    LEFT JOIN users_info ui ON ui.user_id = u.id
        WHERE u.role IN ('user', 'mentor')
        ORDER BY CASE WHEN u.role = 'mentor' THEN 0 ELSE 1 END,
                 ui.first_name ASC NULLS LAST,
                 u.phone ASC`,
    ),
    db.query<MentorStudentOption>(
      `SELECT e.user_id, e.course_id, u.phone, ui.first_name, ui.last_name, lc.title AS course_title
         FROM lms_enrollments e
         JOIN lms_courses lc ON lc.id = e.course_id
         JOIN users u ON u.id = e.user_id::uuid
    LEFT JOIN users_info ui ON ui.user_id = e.user_id::uuid
        WHERE lc.program_key = 'tavana'
          AND lc.status = 'published'
        ORDER BY lc.title, ui.first_name ASC NULLS LAST, u.phone ASC`,
    ),
    db.query<MentorCourseOption>(
      `SELECT id, title
         FROM lms_courses
        WHERE program_key = 'tavana'
          AND status = 'published'
        ORDER BY created_at DESC`,
    ),
  ]);

  const assignments = assignmentsResult.rows;
  const users = usersResult.rows;
  const students = studentsResult.rows;
  const courses = coursesResult.rows;

  const grouped = assignments.reduce<Record<string, AssignmentRow[]>>((acc, row) => {
    const key = row.mentor_id;
    acc[key] = acc[key] ?? [];
    acc[key].push(row);
    return acc;
  }, {});

  return (
    <AdminPage className="text-right">
      <AdminPageHeader
        breadcrumbs={[{ label: "ارتباطات" }, { label: "تخصیص منتور" }]}
        title="تخصیص منتور"
        description="برای دانشجویان هر دوره منتور تعیین کنید یا منتور فعلی آن‌ها را تغییر دهید."
      />

      <MentorAssignmentForm
        action={assignMentorAction}
        users={users}
        students={students}
        courses={courses}
      />

      <section className="rounded-md border">
        <div className="border-b px-5 py-4">
          <h2 className="text-lg font-semibold">گروه های منتورینگ توانا</h2>
        </div>
        {Object.keys(grouped).length === 0 ? (
          <AdminEmptyState title="هنوز منتوری به دانشجویان اختصاص داده نشده است" />
        ) : (
          <div className="divide-y">
            {Object.values(grouped).map((rows) => {
              const mentor = rows[0];
              return (
                <div key={mentor.mentor_id} className="p-5">
                  <div className="mb-4 flex flex-col gap-1 md:flex-row-reverse md:items-center md:justify-between">
                    <h3 className="font-bold">
                      {displayName(mentor.mentor_first_name, mentor.mentor_last_name, mentor.mentor_phone)}
                    </h3>
                    <span className="text-sm text-muted-foreground">{rows.length} دانشجو</span>
                  </div>
                  <AdminTableContainer>
                    <table className="w-full text-sm">
                      <thead className="bg-muted text-muted-foreground">
                        <tr>
                          <th className="p-3 text-right">دوره</th>
                          <th className="p-3 text-right">دانشجو</th>
                          <th className="p-3 text-right">تاریخ تخصیص</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row) => (
                          <tr key={row.id} className="border-t hover:bg-muted/30">
                            <td className="p-3">{row.course_title}</td>
                            <td className="p-3 font-medium">
                              {displayName(row.student_first_name, row.student_last_name, row.student_phone)}
                            </td>
                            <td className="p-3 text-xs text-muted-foreground">
                              {new Date(row.assigned_at).toLocaleDateString("fa-IR")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </AdminTableContainer>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </AdminPage>
  );
}
