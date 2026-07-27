import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  AdminAlert,
  AdminCard,
  AdminEmptyState,
  AdminSection,
  AdminStat,
} from "@/features/admin/ui/AdminPage";
import type { AdminCourseWorkspace } from "@/data-layer/admin/getAdminCourseWorkspace";

export function WorkspaceSectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <AdminSection title={title} description={description} actions={action} />
  );
}

export function WorkspaceStats({
  items,
}: {
  items: ReadonlyArray<{ label: string; value: string | number; hint?: string }>;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <AdminStat
          key={item.label}
          label={item.label}
          value={
            typeof item.value === "number"
              ? item.value.toLocaleString("fa-IR")
              : item.value
          }
          hint={item.hint}
        />
      ))}
    </div>
  );
}

export function WorkspaceWarnings({
  workspace,
}: {
  workspace: AdminCourseWorkspace;
}) {
  if (workspace.warnings.length === 0) {
    return (
      <AdminAlert tone="success">
        پیکربندی اصلی این دوره کامل است و هشدار فعالی وجود ندارد.
      </AdminAlert>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {workspace.warnings.map((warning) => (
        <AdminAlert key={warning.code} tone="warning">
          {warning.message}
        </AdminAlert>
      ))}
    </div>
  );
}

export function EducationNotLinked({
  commerceCourseId,
}: {
  commerceCourseId: string;
}) {
  return (
    <AdminCard>
      <AdminEmptyState
        title="دوره آموزشی مرتبط وجود ندارد"
        description="این دوره در صفحه عمومی و فروش فعال است، اما هنوز به یک دوره آموزشی متصل نشده است. در این مرحله ارتباط به‌صورت خودکار ساخته نمی‌شود."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild variant="outline">
              <Link href="/admin/lms/courses">مشاهده دوره‌های آموزشی</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href={`/admin/courses/${commerceCourseId}/sales`}>
                بازگشت به اطلاعات فروش
              </Link>
            </Button>
          </div>
        }
      />
    </AdminCard>
  );
}
