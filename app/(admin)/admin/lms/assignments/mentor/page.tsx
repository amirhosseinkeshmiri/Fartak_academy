import { assignMentorToStudent } from "@/data-layer/lms/assignments/assignMentorToStudent";
import { requireAdmin } from "@/utils/authGuard";
import { db } from "@/utils/db";
import type { Metadata } from "next";
import { revalidatePath } from "next/cache";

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

type UserOption = {
  id: string;
  phone: string;
  role: string;
  first_name: string | null;
  last_name: string | null;
};

type StudentOption = {
  user_id: string;
  course_id: string;
  phone: string;
  first_name: string | null;
  last_name: string | null;
  course_title: string;
};

type CourseOption = {
  id: string;
  title: string;
};

function displayName(first: string | null, last: string | null, phone: string): string {
  return first || last ? `${first ?? ""} ${last ?? ""}`.trim() : phone;
}

async function assignMentorAction(formData: FormData) {
  "use server";

  const mentorId = String(formData.get("mentorId") ?? "");
  const studentId = String(formData.get("studentId") ?? "");
  const courseId = String(formData.get("courseId") ?? "");

  if (!mentorId || !studentId || !courseId) return;

  await assignMentorToStudent(mentorId, studentId, courseId);
  revalidatePath("/admin/lms/assignments/mentor");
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
    db.query<UserOption>(
      `SELECT u.id, u.phone, u.role, ui.first_name, ui.last_name
         FROM users u
    LEFT JOIN users_info ui ON ui.user_id = u.id
        WHERE u.role IN ('user', 'mentor')
        ORDER BY CASE WHEN u.role = 'mentor' THEN 0 ELSE 1 END,
                 ui.first_name ASC NULLS LAST,
                 u.phone ASC`,
    ),
    db.query<StudentOption>(
      `SELECT e.user_id, e.course_id, u.phone, ui.first_name, ui.last_name, lc.title AS course_title
         FROM lms_enrollments e
         JOIN lms_courses lc ON lc.id = e.course_id
         JOIN users u ON u.id = e.user_id::uuid
    LEFT JOIN users_info ui ON ui.user_id = e.user_id::uuid
        WHERE lc.program_key = 'tavana'
          AND lc.status = 'published'
        ORDER BY lc.title, ui.first_name ASC NULLS LAST, u.phone ASC`,
    ),
    db.query<CourseOption>(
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
    <div className="flex flex-col gap-6 text-right">
      <div>
        <h1 className="text-2xl font-bold">مدیریت منتورهای توانا</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          این بخش از همان سیستم LMS استفاده می کند و تخصیص ها در جدول lms_mentor_student_assignments ذخیره می شوند.
        </p>
      </div>

      <form action={assignMentorAction} className="rounded-md border bg-background p-5">
        <div className="mb-4">
          <h2 className="text-lg font-semibold">تخصیص یا تغییر منتور</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            کاربر انتخاب شده در صورت نیاز به نقش منتور ارتقا داده می شود. دانشجو باید قبلا در دوره توانا ثبت نام شده باشد.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <label className="flex flex-col gap-2 text-sm font-medium">
            منتور
            <select name="mentorId" required className="h-11 rounded-md border bg-background px-3">
              <option value="">انتخاب منتور</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {displayName(user.first_name, user.last_name, user.phone)} - {user.role === "mentor" ? "منتور" : "کاربر"}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-2 text-sm font-medium">
            دانشجوی توانا
            <select name="studentId" required className="h-11 rounded-md border bg-background px-3">
              <option value="">انتخاب دانشجو</option>
              {students.map((student) => (
                <option key={`${student.user_id}-${student.course_id}`} value={student.user_id}>
                  {displayName(student.first_name, student.last_name, student.phone)} - {student.course_title}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-2 text-sm font-medium">
            دوره توانا
            <select name="courseId" required className="h-11 rounded-md border bg-background px-3">
              <option value="">انتخاب دوره</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>{course.title}</option>
              ))}
            </select>
          </label>
        </div>

        <button type="submit" className="mt-5 h-11 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90">
          ثبت تخصیص
        </button>
      </form>

      <section className="rounded-md border">
        <div className="border-b px-5 py-4">
          <h2 className="text-lg font-semibold">گروه های منتورینگ توانا</h2>
        </div>
        {Object.keys(grouped).length === 0 ? (
          <p className="py-10 text-center text-muted-foreground">هنوز تخصیصی برای توانا ثبت نشده است</p>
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
                  <div className="overflow-x-auto">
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
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
