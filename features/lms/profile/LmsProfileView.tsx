import { RoleBadge } from "./RoleBadge";
import { CourseProgressBar } from "@/features/lms/student/CourseProgressBar";
import { User, BookOpen, Users, GraduationCap } from "lucide-react";
import type { LmsProfile } from "@/data-layer/lms/profile/getLmsProfile";
import type { StudentCourseProgress } from "@/data-layer/lms/mentor/getStudentProgress";

type Props = {
  profile: LmsProfile;
  courses?: StudentCourseProgress[]; // student's course progress (optional, pre-fetched)
};

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border rounded-xl p-4 text-center">
      <p className="text-xl font-bold">{value}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
    </div>
  );
}

export function LmsProfileView({ profile, courses }: Props) {
  const { user, studentStats, teacherStats, mentorStats } = profile;

  const displayName =
    user.first_name || user.last_name
      ? `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim()
      : user.phone;

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
          <User className="w-8 h-8 text-primary/50" />
        </div>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-xl font-bold">{displayName}</h2>
            <RoleBadge role={user.role} />
          </div>
          <p className="text-sm text-muted-foreground">{user.phone}</p>
          {user.company_name && (
            <p className="text-xs text-muted-foreground">{user.company_name}</p>
          )}
        </div>
      </div>

      {/* Student section */}
      {studentStats && studentStats.enrolled_count > 0 && (
        <section className="flex flex-col gap-4">
          <h3 className="font-semibold flex items-center gap-2">
            <GraduationCap className="w-4 h-4" /> آمار یادگیری
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat
              label="دوره‌های ثبت‌نامی"
              value={studentStats.enrolled_count}
            />
            <Stat
              label="درس تکمیل‌شده"
              value={`${studentStats.completed_lessons}/${studentStats.total_lessons}`}
            />
            <Stat
              label="تکلیف نمره‌گذاری"
              value={`${studentStats.graded_tasks}/${studentStats.total_tasks}`}
            />
            <Stat label="میانگین نمره" value={studentStats.avg_score ?? "—"} />
          </div>

          {studentStats.completed_lessons > 0 &&
            studentStats.total_lessons > 0 && (
              <div className="border rounded-xl p-4 flex flex-col gap-1">
                <p className="text-sm font-medium mb-1">پیشرفت کلی</p>
                <CourseProgressBar
                  completed={studentStats.completed_lessons}
                  total={studentStats.total_lessons}
                />
              </div>
            )}

          {studentStats.mentor_name && (
            <div className="border rounded-xl p-4 flex items-center gap-3">
              <Users className="w-5 h-5 text-teal-500 shrink-0" />
              <div>
                <p className="text-sm font-medium">منتور</p>
                <p className="text-sm">{studentStats.mentor_name}</p>
                {studentStats.mentor_phone && (
                  <p className="text-xs text-muted-foreground">
                    {studentStats.mentor_phone}
                  </p>
                )}
              </div>
            </div>
          )}

          {courses && courses.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">دوره‌ها</p>
              {courses.map((c) => (
                <div
                  key={c.course_id}
                  className="border rounded-xl p-3 flex flex-col gap-1.5"
                >
                  <p className="text-sm font-medium">{c.course_title}</p>
                  <CourseProgressBar
                    completed={c.completed_lessons}
                    total={c.total_lessons}
                  />
                  <p className="text-xs text-muted-foreground">
                    {c.completed_lessons}/{c.total_lessons} درس &nbsp;·&nbsp;{" "}
                    {c.graded_tasks}/{c.total_tasks} تکلیف
                    {c.avg_score != null && ` · میانگین ${c.avg_score}`}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Teacher section */}
      {teacherStats && teacherStats.chapter_count > 0 && (
        <section className="flex flex-col gap-4">
          <h3 className="font-semibold flex items-center gap-2">
            <BookOpen className="w-4 h-4" /> آمار تدریس
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <Stat label="فصل‌ها" value={teacherStats.chapter_count} />
            <Stat label="درس‌ها" value={teacherStats.lesson_count} />
            <Stat label="تکالیف" value={teacherStats.task_count} />
            <Stat label="نمره‌گذاری" value={teacherStats.graded_count} />
            <Stat label="در انتظار" value={teacherStats.pending_count} />
            <Stat
              label="میانگین نمره داده‌شده"
              value={teacherStats.avg_given_score ?? "—"}
            />
          </div>
        </section>
      )}

      {/* Mentor section */}
      {mentorStats && mentorStats.student_count > 0 && (
        <section className="flex flex-col gap-4">
          <h3 className="font-semibold flex items-center gap-2">
            <Users className="w-4 h-4" /> آمار منتورینگ
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat label="دانشجویان" value={mentorStats.student_count} />
            <Stat label="جلسات کل" value={mentorStats.session_count} />
            <Stat
              label="جلسات این ماه"
              value={mentorStats.sessions_this_month}
            />
            <Stat label="یادداشت‌ها" value={mentorStats.note_count} />
          </div>
        </section>
      )}

      {/* Empty state */}
      {!studentStats?.enrolled_count &&
        !teacherStats?.chapter_count &&
        !mentorStats?.student_count && (
          <div className="border rounded-xl p-10 text-center text-muted-foreground text-sm">
            هنوز فعالیتی در توانا ثبت نشده
          </div>
        )}
    </div>
  );
}
