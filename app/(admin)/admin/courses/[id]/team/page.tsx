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
import { adminGetChapterTeacherRows } from "@/data-layer/lms/assignments/chapterTeacherOwnership";
import { ChapterTeacherAssign } from "@/features/lms/admin/chapters/ChapterTeacherAssign";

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
  const chapters = await adminGetChapterTeacherRows(id, educationalCourseId);
  return (
    <div className="flex flex-col gap-6">
      <WorkspaceSectionHeader
        title="تیم آموزشی"
        description="مدرس فصل مالک آموزشی همان فصل است؛ مسئول ارتباط آموزشی دوره فقط در گفت‌وگوهای دوره حضور دارد."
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
          <h3 className="font-semibold">مسئول ارتباط آموزشی دوره</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            فردی که پیام‌های منتورهای این دوره را دریافت می‌کند.
          </p>
          <p className="mt-4 font-medium">
            {workspace.team.mentorContact ?? "تعیین نشده"}
          </p>
          <Link href={`/admin/lms/courses/${educationalCourseId}/edit`}>
            <Button variant="outline" className="mt-4">
              مدیریت مسئول ارتباط
            </Button>
          </Link>
        </AdminCard>
      </div>
      <section aria-labelledby="chapter-teachers-title" className="space-y-4">
        <div>
          <h2 id="chapter-teachers-title" className="text-lg font-semibold">
            مالکیت آموزشی فصل‌ها
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            هر فصل می‌تواند یک مدرس داشته باشد. این تخصیص دسترسی محتوایی،
            تکالیف و ارزیابی همان فصل را تعیین می‌کند.
          </p>
        </div>
        {chapters.length === 0 ? (
          <AdminEmptyState
            title="هنوز فصلی برای این دوره ایجاد نشده است"
            description="پس از ایجاد فصل می‌توانید مدرس مسئول آن را در همین بخش تعیین کنید."
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {chapters.map((chapter) => (
              <AdminCard key={chapter.chapter_id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">
                      فصل {(chapter.order_index + 1).toLocaleString("fa-IR")}
                    </p>
                    <h3 className="truncate font-semibold" title={chapter.chapter_title}>
                      {chapter.chapter_title}
                    </h3>
                  </div>
                  <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs">
                    {chapter.teacher_id ? "دارای مدرس" : "بدون مدرس"}
                  </span>
                </div>
                <p className="mt-3 text-sm">
                  مدرس فعلی:{" "}
                  <strong>{chapter.teacher_name ?? "هنوز تعیین نشده است"}</strong>
                </p>
                <div className="mt-4">
                  <ChapterTeacherAssign
                    commerceCourseId={id}
                    lmsCourseId={educationalCourseId}
                    chapterId={chapter.chapter_id}
                    currentTeacher={
                      chapter.teacher_id &&
                      chapter.teacher_name &&
                      chapter.teacher_phone
                        ? {
                            id: chapter.teacher_id,
                            name: chapter.teacher_name,
                            phone: chapter.teacher_phone,
                          }
                        : null
                    }
                  />
                </div>
              </AdminCard>
            ))}
          </div>
        )}
      </section>
      {workspace.team.chapterTeacherCount === 0 &&
        !workspace.team.mentorContact && (
          <AdminEmptyState
            title="تیم آموزشی هنوز تکمیل نشده است"
            description="مدرس‌های فصل و مسئول ارتباط آموزشی دوره را از مسیرهای موجود تعیین کنید."
          />
        )}
    </div>
  );
}
