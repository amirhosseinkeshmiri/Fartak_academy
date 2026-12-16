import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  getAdminCourseWorkspace,
  getCourseWorkspaceRecentStudents,
} from "@/data-layer/admin/getAdminCourseWorkspace";
import {
  AdminAlert,
  AdminCard,
  AdminEmptyState,
  AdminTableContainer,
} from "@/features/admin/ui/AdminPage";
import {
  WorkspaceSectionHeader,
  WorkspaceStats,
} from "@/features/admin/courses/workspace/CourseWorkspaceUI";

export default async function CourseWorkspaceStudentsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const workspace = await getAdminCourseWorkspace(id);
  if (!workspace) notFound();
  const recent = await getCourseWorkspaceRecentStudents(workspace);

  return (
    <div className="flex flex-col gap-6">
      <WorkspaceSectionHeader
        title="دانشجویان"
        description="خرید دوره و دسترسی آموزشی دو سابقه جدا هستند و در این بخش ادغام نمی‌شوند."
      />
      <AdminAlert tone="info">
        خرید دوره سابقه تجاری و پرداخت را نشان می‌دهد. دسترسی آموزشی مشخص
        می‌کند چه کسی می‌تواند محتوای آموزشی را مشاهده کند.
      </AdminAlert>
      <WorkspaceStats
        items={[
          {
            label: "خرید دوره",
            value: workspace.commerce.enrollmentCount,
          },
          {
            label: "دسترسی آموزشی",
            value: workspace.education.accessCount,
          },
        ]}
      />
      <AdminCard className="flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link href="/admin/enrollments">مشاهده خریدها</Link>
        </Button>
        {workspace.identity.educationalCourseId && (
          <Button asChild variant="outline">
            <Link href={`/admin/lms/enrollments?courseId=${workspace.identity.educationalCourseId}`}>
              مدیریت دسترسی آموزشی
            </Link>
          </Button>
        )}
      </AdminCard>
      <AdminTableContainer>
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="p-3 text-right">دانشجو</th>
              <th className="p-3 text-right">شماره تماس</th>
              <th className="p-3 text-right">نوع سابقه</th>
              <th className="p-3 text-right">تاریخ</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((student) => (
              <tr
                key={`${student.source}-${student.userId}-${student.occurredAt}`}
                className="border-t"
              >
                <td className="p-3 font-medium">{student.name}</td>
                <td className="p-3">{student.phone}</td>
                <td className="p-3">
                  {student.source === "purchase"
                    ? "خرید دوره"
                    : "دسترسی آموزشی"}
                </td>
                <td className="p-3 text-muted-foreground">
                  {new Date(student.occurredAt).toLocaleDateString("fa-IR")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {recent.length === 0 && (
          <AdminEmptyState
            title="هنوز دانشجویی ثبت نشده است"
            description="پس از خرید دوره یا افزودن دسترسی آموزشی، تازه‌ترین سوابق اینجا نمایش داده می‌شوند."
          />
        )}
      </AdminTableContainer>
    </div>
  );
}
