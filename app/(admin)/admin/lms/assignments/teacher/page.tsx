import { requireAdmin } from "@/utils/authGuard";
import { db } from "@/utils/db";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import type { Metadata } from "next";
import {
  AdminEmptyState,
  AdminPage,
  AdminPageHeader,
  AdminTableContainer,
} from "@/features/admin/ui/AdminPage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | تخصیص استاد" };

type AssignmentRow = {
  id: string;
  teacher_id: string;
  chapter_id: string;
  assigned_at: string;
  teacher_phone: string;
  teacher_first_name: string | null;
  teacher_last_name: string | null;
  chapter_title: string;
  order_index: number;
  course_id: string;
  course_title: string;
  course_slug: string;
};

export default async function TeacherAssignmentsPage() {
  await requireAdmin();

  const result = await db.query<AssignmentRow>(
    `SELECT tca.id, tca.teacher_id, tca.chapter_id, tca.assigned_at,
            u.phone  AS teacher_phone,
            ui.first_name AS teacher_first_name,
            ui.last_name  AS teacher_last_name,
            ch.title AS chapter_title,
            ch.order_index,
            lc.id    AS course_id,
            lc.title AS course_title,
            lc.slug  AS course_slug
       FROM lms_teacher_chapter_assignments tca
       JOIN users       u  ON u.id   = tca.teacher_id::uuid
  LEFT JOIN users_info  ui ON ui.user_id = tca.teacher_id::uuid
       JOIN lms_chapters ch ON ch.id = tca.chapter_id
       JOIN lms_courses  lc ON lc.id = ch.course_id
      ORDER BY lc.title, ch.order_index`,
  );

  const assignments = result.rows;

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "دوره‌ها" }, { label: "استادان فصل" }]}
        title="استادان فصل"
        description="فهرست استادان فعلی فصل‌ها؛ تغییر استاد از بخش محتوای هر دوره انجام می‌شود."
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/lms/courses">توانا</Link>
          </Button>
        }
      />

      <AdminTableContainer label="استادان فصل">
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="p-3 text-right">دوره</th>
              <th className="p-3 text-right">فصل</th>
              <th className="p-3 text-right">استاد</th>
              <th className="p-3 text-right">تاریخ تخصیص</th>
              <th className="p-3 text-right">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {assignments.map((a) => (
              <tr
                key={a.id}
                className="border-t hover:bg-muted/30 transition-colors"
              >
                <td className="p-3">{a.course_title}</td>
                <td className="p-3 font-medium">{a.chapter_title}</td>
                <td className="p-3">
                  {a.teacher_first_name || a.teacher_last_name
                    ? `${a.teacher_first_name ?? ""} ${a.teacher_last_name ?? ""}`.trim()
                    : a.teacher_phone}
                </td>
                <td className="p-3 text-muted-foreground text-xs">
                  {new Date(a.assigned_at).toLocaleDateString("fa-IR")}
                </td>
                <td className="p-3">
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/admin/lms/courses/${a.course_id}/chapters`}>
                      مدیریت فصل
                    </Link>
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {assignments.length === 0 && (
          <AdminEmptyState
            title="هنوز استادی به فصل‌ها اختصاص داده نشده است"
            description="برای تعیین استاد، دوره توانا را باز کنید و از بخش مدیریت فصل‌ها استفاده کنید."
          />
        )}
      </AdminTableContainer>
    </AdminPage>
  );
}
