import Link from "next/link";
import { requireAdmin } from "@/utils/authGuard";
import { db } from "@/utils/db";
import { Button } from "@/components/ui/button";
import {
  AdminEmptyState,
  AdminPage,
  AdminPageHeader,
} from "@/features/admin/ui/AdminPage";

export const dynamic = "force-dynamic";

export default async function MentorAssignmentsPage() {
  await requireAdmin();
  const courses = await db.query<{
    commerce_course_id: string;
    title: string;
    student_count: number;
    assigned_count: number;
  }>(
    `SELECT
       course.commerce_course_id,
       course.title,
       COUNT(enrollment.user_id)::int AS student_count,
       COUNT(assignment.id)::int AS assigned_count
     FROM lms_courses course
     LEFT JOIN lms_enrollments enrollment ON enrollment.course_id = course.id
     LEFT JOIN lms_mentor_student_assignments assignment
       ON assignment.course_id = course.id
      AND assignment.student_id = enrollment.user_id
     WHERE course.program_key = 'tavana'
       AND course.commerce_course_id IS NOT NULL
     GROUP BY course.id
     ORDER BY course.created_at DESC
     LIMIT 50`,
  );

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "ارتباطات" }, { label: "تخصیص منتور" }]}
        title="تخصیص منتور"
        description="برای دانشجویان هر دوره منتور تعیین کنید؛ تخصیص در فضای همان دوره مدیریت می‌شود."
      />
      {courses.rows.length === 0 ? (
        <AdminEmptyState
          title="دوره توانای متصل وجود ندارد"
          description="پس از اتصال دوره و توانا، مدیریت منتورها در دسترس قرار می‌گیرد."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {courses.rows.map((course) => (
            <article
              key={course.commerce_course_id}
              className="rounded-xl border p-4"
            >
              <h2 className="font-semibold">{course.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {course.assigned_count.toLocaleString("fa-IR")} از{" "}
                {course.student_count.toLocaleString("fa-IR")} دانشجو دارای
                منتور
              </p>
              <Button asChild variant="outline" className="mt-4">
                <Link
                  href={`/admin/courses/${course.commerce_course_id}/communication`}
                >
                  مدیریت منتورها
                </Link>
              </Button>
            </article>
          ))}
        </div>
      )}
    </AdminPage>
  );
}
