import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AdminPageHeader,
  AdminStatusBadge,
} from "@/features/admin/ui/AdminPage";
import type { AdminCourseWorkspace } from "@/data-layer/admin/getAdminCourseWorkspace";

export function CourseWorkspaceHeader({
  workspace,
}: {
  workspace: AdminCourseWorkspace;
}) {
  return (
    <AdminPageHeader
      breadcrumbs={[
        { label: "دوره‌ها", href: "/admin/courses" },
        { label: workspace.identity.title },
      ]}
      title={workspace.identity.title}
      description={
        <div className="flex flex-wrap items-center gap-2">
          <span>وضعیت فروش:</span>
          <AdminStatusBadge status={workspace.commerce.status} />
          <span className="mr-2">توانا:</span>
          {workspace.education.status ? (
            <AdminStatusBadge status={workspace.education.status} />
          ) : (
            <AdminStatusBadge status="inactive">متصل نیست</AdminStatusBadge>
          )}
        </div>
      }
      actions={
        <>
          <Button asChild variant="outline">
            <Link
              href={`/courses/${workspace.identity.pageAddress}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              مشاهده صفحه
              <ExternalLink className="size-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link
              href={`/admin/courses/${workspace.identity.commerceCourseId}/edit`}
            >
              ویرایش اطلاعات فروش
            </Link>
          </Button>
        </>
      }
    />
  );
}
