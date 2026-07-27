import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getAdminCourseWorkspace } from "@/data-layer/admin/getAdminCourseWorkspace";
import {
  EducationNotLinked,
  WorkspaceSectionHeader,
  WorkspaceStats,
} from "@/features/admin/courses/workspace/CourseWorkspaceUI";

export default async function CourseWorkspaceAssignmentsPage({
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
        title="تکالیف و ارزیابی"
        description="خلاصه تکالیف و وضعیت بررسی پاسخ‌ها؛ نمره‌دهی همچنان در مسیر فعلی هر فصل انجام می‌شود."
        action={
          <Button asChild>
            <Link href={`/admin/lms/courses/${educationalCourseId}/chapters`}>
              مشاهده فصل‌ها و تکالیف
            </Link>
          </Button>
        }
      />
      <WorkspaceStats
        items={[
          { label: "تکلیف", value: workspace.education.assignmentCount },
          { label: "کل ارسال‌ها", value: workspace.education.submissionCount },
          {
            label: "در انتظار بررسی",
            value: workspace.education.pendingSubmissionCount,
          },
          {
            label: "نمره‌گذاری‌شده",
            value: workspace.education.gradedSubmissionCount,
          },
        ]}
      />
    </div>
  );
}
