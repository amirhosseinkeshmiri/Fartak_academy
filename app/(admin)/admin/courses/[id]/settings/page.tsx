import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getAdminCourseWorkspace } from "@/data-layer/admin/getAdminCourseWorkspace";
import {
  AdminAlert,
  AdminCard,
  AdminStatusBadge,
} from "@/features/admin/ui/AdminPage";
import { WorkspaceSectionHeader } from "@/features/admin/courses/workspace/CourseWorkspaceUI";

export default async function CourseWorkspaceSettingsPage({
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
        title="تنظیمات"
        description="وضعیت‌ها و تنظیمات واقعی موجود برای این دوره"
      />
      <AdminCard className="grid gap-5 sm:grid-cols-2">
        <div>
          <p className="text-sm text-muted-foreground">وضعیت فروش</p>
          <div className="mt-2">
            <AdminStatusBadge status={workspace.commerce.status}>
              {workspace.commerce.status === "active"
                ? "فعال"
                : workspace.commerce.status}
            </AdminStatusBadge>
          </div>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">وضعیت آموزش</p>
          <div className="mt-2">
            <AdminStatusBadge
              status={workspace.education.status ?? "inactive"}
            >
              {workspace.education.status ?? "متصل نیست"}
            </AdminStatusBadge>
          </div>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">نشانی صفحه فروش</p>
          <p className="mt-2" dir="ltr">
            /courses/{workspace.identity.pageAddress}
          </p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">نشانی صفحه آموزش</p>
          <p className="mt-2" dir="ltr">
            {workspace.education.pageAddress
              ? `/dashboard/lms/${workspace.education.pageAddress}`
              : "—"}
          </p>
        </div>
      </AdminCard>
      <AdminCard className="flex flex-wrap gap-2">
        <Link href={`/admin/courses/${id}/edit`}>
          <Button variant="outline">ویرایش تنظیمات فروش</Button>
        </Link>
        {workspace.identity.educationalCourseId && (
          <Link
            href={`/admin/lms/courses/${workspace.identity.educationalCourseId}/edit`}
          >
            <Button variant="outline">ویرایش تنظیمات آموزش</Button>
          </Link>
        )}
      </AdminCard>
      <AdminAlert tone="warning">
        حذف دائمی دوره‌ها فقط از فهرست‌های عملیاتی موجود انجام می‌شود و ممکن
        است سوابق مرتبط را تحت تأثیر قرار دهد. این فضای کاری عملیات حذف جدیدی
        اضافه نمی‌کند.
      </AdminAlert>
    </div>
  );
}
