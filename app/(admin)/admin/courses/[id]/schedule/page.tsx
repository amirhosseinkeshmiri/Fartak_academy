import { notFound } from "next/navigation";
import { getAdminCourseWorkspace } from "@/data-layer/admin/getAdminCourseWorkspace";
import { getAdminCourseSchedule } from "@/data-layer/lms/schedule/lmsCourseSchedule";
import { adminGetChapterTeacherRows } from "@/data-layer/lms/assignments/chapterTeacherOwnership";
import {
  EducationNotLinked,
  WorkspaceSectionHeader,
  WorkspaceStats,
} from "@/features/admin/courses/workspace/CourseWorkspaceUI";
import { ScheduleManager } from "@/features/lms/admin/schedule/ScheduleManager";

export default async function CourseWorkspaceSchedulePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const workspace = await getAdminCourseWorkspace(id);
  if (!workspace) notFound();
  const courseId = workspace.identity.educationalCourseId;
  if (!courseId) return <EducationNotLinked commerceCourseId={id} />;

  const [items, chapterRows] = await Promise.all([
    getAdminCourseSchedule(courseId),
    adminGetChapterTeacherRows(id, courseId),
  ]);
  const chapters = chapterRows.map((chapter) => ({
    id: chapter.chapter_id,
    title: chapter.chapter_title,
    teacherId: chapter.teacher_id,
    teacherName: chapter.teacher_name,
  }));

  return (
    <div className="flex flex-col gap-6">
      <WorkspaceSectionHeader
        title="برنامه برگزاری"
        description="جلسات حضوری، آنلاین یا ترکیبی دوره را با ارتباط اختیاری به فصل و مدرس آموزشی مدیریت کنید."
      />
      <WorkspaceStats
        items={[
          { label: "کل جلسات", value: items.length },
          {
            label: "پیش‌نویس",
            value: items.filter((item) => item.status === "draft").length,
          },
          {
            label: "برنامه‌ریزی‌شده",
            value: items.filter((item) => item.status === "scheduled").length,
          },
          {
            label: "برگزارشده",
            value: items.filter((item) => item.status === "completed").length,
          },
          {
            label: "لغوشده یا جابه‌جاشده",
            value: items.filter(
              (item) =>
                item.status === "cancelled" || item.status === "rescheduled",
            ).length,
          },
        ]}
      />
      <ScheduleManager
        commerceCourseId={id}
        initialItems={items}
        chapters={chapters}
      />
    </div>
  );
}
