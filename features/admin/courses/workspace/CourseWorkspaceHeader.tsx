import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AdminPageHeader,
  AdminStatusBadge,
} from "@/features/admin/ui/AdminPage";
import type { AdminCourseWorkspace } from "@/data-layer/admin/getAdminCourseWorkspace";

const COMMERCE_STATUS_LABELS: Record<string, string> = {
  active: "فعال",
  archived: "بایگانی",
  inactive: "غیرفعال",
};

const EDUCATION_STATUS_LABELS: Record<string, string> = {
  published: "منتشرشده",
  draft: "پیش‌نویس",
  archived: "بایگانی",
};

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
          <AdminStatusBadge status={workspace.commerce.status}>
            {COMMERCE_STATUS_LABELS[workspace.commerce.status] ??
              workspace.commerce.status}
          </AdminStatusBadge>
          <span className="mr-2">آموزش:</span>
          {workspace.education.status ? (
            <AdminStatusBadge status={workspace.education.status}>
              {EDUCATION_STATUS_LABELS[workspace.education.status] ??
                workspace.education.status}
            </AdminStatusBadge>
          ) : (
            <AdminStatusBadge status="inactive">متصل نیست</AdminStatusBadge>
          )}
        </div>
      }
      actions={
        <>
          <Link href={`/courses/${workspace.identity.pageAddress}`} target="_blank">
            <Button variant="outline">
              مشاهده صفحه
              <ExternalLink className="size-4" aria-hidden="true" />
            </Button>
          </Link>
          <Link href={`/admin/courses/${workspace.identity.commerceCourseId}/edit`}>
            <Button variant="outline">ویرایش اطلاعات فروش</Button>
          </Link>
        </>
      }
    />
  );
}
