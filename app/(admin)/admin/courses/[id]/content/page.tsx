import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getAdminCourseWorkspace } from "@/data-layer/admin/getAdminCourseWorkspace";
import {
  EducationNotLinked,
  WorkspaceSectionHeader,
  WorkspaceStats,
} from "@/features/admin/courses/workspace/CourseWorkspaceUI";

export default async function CourseWorkspaceContentPage({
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

  const educationalCourseId = workspace.identity.educationalCourseId;
  return (
    <div className="flex flex-col gap-6">
      <WorkspaceSectionHeader
        title="محتوای آموزشی"
        description="نمای کلی فصل‌ها، درس‌ها، فایل‌ها و تکالیف دوره"
        action={
          <Button asChild>
            <Link href={`/admin/lms/courses/${educationalCourseId}/chapters`}>
              مدیریت فصل‌ها
            </Link>
          </Button>
        }
      />
      <WorkspaceStats
        items={[
          { label: "فصل", value: workspace.education.chapterCount },
          { label: "درس", value: workspace.education.lessonCount },
          { label: "فایل آموزشی", value: workspace.education.resourceCount },
          { label: "تکلیف", value: workspace.education.assignmentCount },
        ]}
      />
    </div>
  );
}
