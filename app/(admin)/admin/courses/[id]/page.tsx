import { notFound } from "next/navigation";
import { getAdminCourseWorkspace } from "@/data-layer/admin/getAdminCourseWorkspace";
import {
  WorkspaceSectionHeader,
  WorkspaceStats,
  WorkspaceWarnings,
} from "@/features/admin/courses/workspace/CourseWorkspaceUI";

export default async function CourseWorkspaceOverviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const workspace = await getAdminCourseWorkspace(id);
  if (!workspace) notFound();

  return (
    <div className="flex flex-col gap-6">
      <WorkspaceSectionHeader
        title="نمای کلی"
        description="خلاصه وضعیت فروش، آموزش، دانشجویان و تیم این دوره"
      />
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
          {
            label: "ساختار آموزشی",
            value: workspace.education.chapterCount,
            hint: `${workspace.education.lessonCount.toLocaleString("fa-IR")} درس و ${workspace.education.resourceCount.toLocaleString("fa-IR")} فایل`,
          },
          {
            label: "ارسال در انتظار بررسی",
            value: workspace.education.pendingSubmissionCount,
          },
          {
            label: "استاد فصل",
            value: workspace.team.chapterTeacherCount,
          },
          {
            label: "منتور",
            value: workspace.team.mentorCount,
          },
          {
            label: "قیمت",
            value: `${workspace.commerce.price.toLocaleString("fa-IR")} تومان`,
          },
          {
            label: "تعداد نمایشی دانشجویان",
            value: workspace.commerce.publicStudentCount,
          },
        ]}
      />
      <WorkspaceWarnings workspace={workspace} />
    </div>
  );
}
