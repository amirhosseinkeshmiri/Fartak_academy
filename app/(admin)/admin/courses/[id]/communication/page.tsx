import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getAdminCourseWorkspace } from "@/data-layer/admin/getAdminCourseWorkspace";
import {
  AdminAlert,
  AdminCard,
  AdminEmptyState,
} from "@/features/admin/ui/AdminPage";
import {
  EducationNotLinked,
  WorkspaceSectionHeader,
  WorkspaceStats,
} from "@/features/admin/courses/workspace/CourseWorkspaceUI";
import { adminGetMentorStudentAssignments } from "@/data-layer/lms/assignments/mentorCommunicationAdmin";
import { MentorStudentAssignmentControl } from "@/features/lms/admin/assignments/MentorStudentAssignmentControl";

export default async function CourseWorkspaceCommunicationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { id } = await params;
  const requestedPage = Number.parseInt((await searchParams).page ?? "1", 10);
  const page = Number.isFinite(requestedPage) ? Math.max(1, requestedPage) : 1;
  const workspace = await getAdminCourseWorkspace(id);
  if (!workspace) notFound();

  if (!workspace.identity.educationalCourseId) {
    return <EducationNotLinked commerceCourseId={id} />;
  }

  const educationalCourseId = workspace.identity.educationalCourseId;
  const rows = await adminGetMentorStudentAssignments(educationalCourseId, page);
  const hasNext = rows.length > 20;
  const students = rows.slice(0, 20);

  return (
    <div className="flex flex-col gap-6">
      <WorkspaceSectionHeader
        title="ارتباطات"
        description="خلاصه ارتباطات منتورینگ و مسیرهای موجود برای مدیریت مسئولیت‌ها"
      />
      <WorkspaceStats
        items={[
          { label: "منتور فعال", value: workspace.team.mentorCount },
          {
            label: "دانشجوی دارای منتور",
            value: workspace.team.mentorStudentCount,
          },
          {
            label: "مسئول ارتباط آموزشی دوره",
            value: workspace.team.mentorContact ?? "تعیین نشده",
          },
        ]}
      />
      <AdminCard className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/admin/lms/assignments/mentor">مدیریت تخصیص منتور</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={`/admin/lms/courses/${workspace.identity.educationalCourseId}/edit`}>
            مسئول ارتباط آموزشی دوره
          </Link>
        </Button>
      </AdminCard>
      <AdminAlert tone="info">
        تغییر منتور، دسترسی منتور قبلی را فوراً قطع می‌کند. تاریخچه برای دانشجو
        و مدیر باقی می‌ماند و منتور جدید گفت‌وگوی جداگانه دارد.
      </AdminAlert>
      <section aria-labelledby="mentor-students-title" className="space-y-4">
        <div>
          <h2 id="mentor-students-title" className="text-lg font-semibold">
            منتور دانشجویان دوره
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            دانشجویان به‌صورت صفحه‌بندی‌شده، حداکثر ۲۰ نفر در هر صفحه.
          </p>
        </div>
        {students.length === 0 ? (
          <AdminEmptyState
            title="دانشجوی دارای دسترسی آموزشی وجود ندارد"
            description="پس از ثبت دسترسی آموزشی، تخصیص منتور در این بخش در دسترس است."
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {students.map((student) => (
              <AdminCard key={student.student_id}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{student.student_name}</h3>
                    <p className="text-xs text-muted-foreground">
                      {student.student_phone}
                    </p>
                  </div>
                  <span className="rounded-full bg-muted px-2.5 py-1 text-xs">
                    {student.mentor_id ? "دارای منتور" : "بدون منتور"}
                  </span>
                </div>
                <p className="mt-3 text-sm">
                  منتور فعلی:{" "}
                  <strong>{student.mentor_name ?? "هنوز تعیین نشده است"}</strong>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  جلسه فعال: {student.active_session_id ? "آماده" : "وجود ندارد"}
                  {" · "}
                  گفت‌وگوی قبلی:{" "}
                  {student.historical_session_count.toLocaleString("fa-IR")}
                </p>
                <div className="mt-4">
                  <MentorStudentAssignmentControl
                    courseId={educationalCourseId}
                    studentId={student.student_id}
                    assignmentId={student.assignment_id}
                    currentMentor={
                      student.mentor_id &&
                      student.mentor_name &&
                      student.mentor_phone
                        ? {
                            id: student.mentor_id,
                            name: student.mentor_name,
                            phone: student.mentor_phone,
                          }
                        : null
                    }
                  />
                </div>
                {student.active_session_id && (
                  <Button asChild variant="outline" size="sm" className="mt-3">
                    <Link href={`/admin/lms/chat/${student.active_session_id}`}>
                      مشاهده گفت‌وگو
                    </Link>
                  </Button>
                )}
                {student.latest_historical_session_id && (
                  <Button asChild variant="ghost" size="sm" className="mt-3">
                    <Link
                      href={`/admin/lms/chat/${student.latest_historical_session_id}`}
                    >
                      مشاهده آخرین گفت‌وگوی قبلی
                    </Link>
                  </Button>
                )}
              </AdminCard>
            ))}
            <nav
              aria-label="صفحه‌بندی دانشجویان"
              className="flex justify-between lg:col-span-2"
            >
              <Button asChild variant="outline" disabled={page === 1}>
                <Link
                  href={`/admin/courses/${id}/communication?page=${page - 1}`}
                  aria-disabled={page === 1}
                  tabIndex={page === 1 ? -1 : undefined}
                >
                  صفحه قبل
                </Link>
              </Button>
              {hasNext && (
                <Button asChild variant="outline">
                  <Link href={`/admin/courses/${id}/communication?page=${page + 1}`}>
                    صفحه بعد
                  </Link>
                </Button>
              )}
            </nav>
          </div>
        )}
      </section>
    </div>
  );
}
