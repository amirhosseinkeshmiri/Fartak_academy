import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getAdminCourseWorkspace } from "@/data-layer/admin/getAdminCourseWorkspace";
import {
  AdminCard,
  AdminEmptyState,
} from "@/features/admin/ui/AdminPage";
import {
  EducationNotLinked,
  WorkspaceSectionHeader,
} from "@/features/admin/courses/workspace/CourseWorkspaceUI";

export default async function CourseWorkspaceTeamPage({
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
        title="تیم آموزشی"
        description="مسئولیت‌های معرفی عمومی، تدریس فصل و پاسخ‌گویی به منتورها مستقل از یکدیگر هستند."
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <AdminCard>
          <h3 className="font-semibold">مدرس معرفی‌شده</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            نامی که در اطلاعات عمومی دوره نمایش داده می‌شود.
          </p>
          <p className="mt-4 font-medium">
            {workspace.commerce.displayedInstructor ?? "تعیین نشده"}
          </p>
          <Link href={`/admin/courses/${id}/edit`}>
            <Button variant="outline" className="mt-4">
              ویرایش اطلاعات عمومی
            </Button>
          </Link>
        </AdminCard>
        <AdminCard>
          <h3 className="font-semibold">استاد فصل</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            استادانی که مسئول محتوای فصل و بررسی تکالیف هستند.
          </p>
          <p className="mt-4 text-2xl font-bold">
            {workspace.team.chapterTeacherCount.toLocaleString("fa-IR")}
          </p>
          <Link href={`/admin/lms/courses/${educationalCourseId}/chapters`}>
            <Button variant="outline" className="mt-4">
              تعیین استاد فصل
            </Button>
          </Link>
        </AdminCard>
        <AdminCard>
          <h3 className="font-semibold">مسئول پاسخ‌گویی به منتورها</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            فردی که پیام‌های منتورهای این دوره را دریافت می‌کند.
          </p>
          <p className="mt-4 font-medium">
            {workspace.team.mentorContact ?? "تعیین نشده"}
          </p>
          <Link href={`/admin/lms/courses/${educationalCourseId}/edit`}>
            <Button variant="outline" className="mt-4">
              مدیریت مسئول پاسخ‌گویی
            </Button>
          </Link>
        </AdminCard>
      </div>
      {workspace.team.chapterTeacherCount === 0 &&
        !workspace.team.mentorContact && (
          <AdminEmptyState
            title="تیم آموزشی هنوز تکمیل نشده است"
            description="استادان فصل و مسئول پاسخ‌گویی به منتورها را از مسیرهای موجود تعیین کنید."
          />
        )}
    </div>
  );
}
