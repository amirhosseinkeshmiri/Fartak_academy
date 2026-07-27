import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  AdminAlert,
  AdminCard,
  AdminEmptyState,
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
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="mt-1 text-sm leading-7 text-muted-foreground">
          {description}
        </p>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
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
        <AdminCard key={item.label}>
          <p className="text-sm text-muted-foreground">{item.label}</p>
          <p className="mt-2 text-2xl font-bold">
            {typeof item.value === "number"
              ? item.value.toLocaleString("fa-IR")
              : item.value}
          </p>
          {item.hint && (
            <p className="mt-1 text-xs leading-6 text-muted-foreground">
              {item.hint}
            </p>
          )}
        </AdminCard>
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
            <Link href="/admin/lms/courses">
              <Button variant="outline">مشاهده دوره‌های آموزشی</Button>
            </Link>
            <Link href={`/admin/courses/${commerceCourseId}/sales`}>
              <Button variant="outline">بازگشت به اطلاعات فروش</Button>
            </Link>
          </div>
        }
      />
    </AdminCard>
  );
}
