import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getAdminCourseWorkspace } from "@/data-layer/admin/getAdminCourseWorkspace";
import {
  AdminAlert,
  AdminCard,
} from "@/features/admin/ui/AdminPage";
import {
  EducationNotLinked,
  WorkspaceSectionHeader,
  WorkspaceStats,
} from "@/features/admin/courses/workspace/CourseWorkspaceUI";

export default async function CourseWorkspaceCommunicationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const workspace = await getAdminCourseWorkspace(id);
  if (!workspace) notFound();

  if (!workspace.identity.educationalCourseId) {
    return <EducationNotLinked commerceCourseId={id} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <WorkspaceSectionHeader
        title="ارتباطات"
        description="خلاصه ارتباطات منتورینگ و مسیرهای موجود برای مدیریت مسئولیت‌ها"
      />
      <WorkspaceStats
        items={[
          { label: "منتور فعال", value: workspace.team.mentorCount },
          {
            label: "دانشجوی دارای منتور",
            value: workspace.team.mentorStudentCount,
          },
          {
            label: "مسئول پاسخ‌گویی",
            value: workspace.team.mentorContact ?? "تعیین نشده",
          },
        ]}
      />
      <AdminCard className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/admin/lms/assignments/mentor">مدیریت تخصیص منتور</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={`/admin/lms/courses/${workspace.identity.educationalCourseId}/edit`}>
            مسئول پاسخ‌گویی به منتورها
          </Link>
        </Button>
      </AdminCard>
      <AdminAlert tone="info">
        گفت‌وگوها، جلسات و یادداشت‌های منتورینگ در پرتال‌های عملیاتی فعلی
        نگهداری می‌شوند. این فضای مدیریت رفتار ارتباطی آن‌ها را تغییر نمی‌دهد.
      </AdminAlert>
    </div>
  );
}
