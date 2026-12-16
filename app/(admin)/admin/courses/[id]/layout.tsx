import { notFound } from "next/navigation";
import { getAdminCourseWorkspace } from "@/data-layer/admin/getAdminCourseWorkspace";
import { AdminPage } from "@/features/admin/ui/AdminPage";
import { CourseWorkspaceHeader } from "@/features/admin/courses/workspace/CourseWorkspaceHeader";
import { CourseWorkspaceNavigation } from "@/features/admin/courses/workspace/CourseWorkspaceNavigation";

export default async function CourseWorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const workspace = await getAdminCourseWorkspace(id);
  if (!workspace) notFound();

  return (
    <AdminPage>
      <CourseWorkspaceHeader workspace={workspace} />
      <CourseWorkspaceNavigation commerceCourseId={id} />
      {children}
    </AdminPage>
  );
}
