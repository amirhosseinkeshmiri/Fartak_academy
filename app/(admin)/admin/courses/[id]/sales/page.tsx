import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getAdminCourseWorkspace } from "@/data-layer/admin/getAdminCourseWorkspace";
import {
  AdminCard,
  AdminStatusBadge,
} from "@/features/admin/ui/AdminPage";
import { WorkspaceSectionHeader } from "@/features/admin/courses/workspace/CourseWorkspaceUI";

export default async function CourseWorkspaceSalesPage({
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
        title="صفحه و فروش"
        description="اطلاعات صفحه عمومی، قیمت و وضعیت عرضه دوره"
        action={
          <Button asChild>
            <Link href={`/admin/courses/${id}/edit`}>ویرایش اطلاعات فروش</Link>
          </Button>
        }
      />
      <AdminCard className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
          <p className="text-sm text-muted-foreground">قیمت</p>
          <p className="mt-2 font-semibold">
            {workspace.commerce.price.toLocaleString("fa-IR")} تومان
          </p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">مدرس معرفی‌شده</p>
          <p className="mt-2 font-semibold">
            {workspace.commerce.displayedInstructor ?? "تعیین نشده"}
          </p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">نشانی صفحه</p>
          <p className="mt-2 font-medium" dir="ltr">
            /courses/{workspace.identity.pageAddress}
          </p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">خرید ثبت‌شده</p>
          <p className="mt-2 font-semibold">
            {workspace.commerce.enrollmentCount.toLocaleString("fa-IR")}
          </p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">دوره آموزشی مرتبط</p>
          <p className="mt-2 font-semibold">
            {workspace.identity.educationalCourseId ? "متصل است" : "متصل نیست"}
          </p>
        </div>
      </AdminCard>
    </div>
  );
}
