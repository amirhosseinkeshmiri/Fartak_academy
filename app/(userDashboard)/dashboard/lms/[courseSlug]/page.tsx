import { getLmsCourse } from "@/data-layer/lms/courses/getLmsCourse";
import { getChapters } from "@/data-layer/lms/chapters/getChapters";
import { getLmsProgress } from "@/data-layer/lms/user/getLmsProgress";
import { getLessons } from "@/data-layer/lms/lessons/getLessons";
import { assertLmsAccess } from "@/utils/lmsRbac";
import { CourseProgressBar } from "@/features/lms/student/CourseProgressBar";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/data-layer/user/getSession";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}): Promise<Metadata> {
  const { courseSlug } = await params;
  const data = await getLmsCourse(courseSlug);
  return { title: data.course ? `${data.course.title} | فرتاک LMS` : "دوره | فرتاک" };
}

export default async function LmsCourseDetailPage({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}) {
  const { courseSlug } = await params;

  const session = await getSession();
  if (!session) redirect("/login");

  const { course, error } = await getLmsCourse(courseSlug);
  if (!course || error) notFound();

  try {
    await assertLmsAccess(course.id);
  } catch {
    redirect("/dashboard/lms");
  }

  const [chapters, completedSet] = await Promise.all([
    getChapters(course.id),
    getLmsProgress(course.id),
  ]);

  // Fetch lesson counts per chapter for progress display
  const chapterLessons = await Promise.all(
    chapters.chapters.map((ch) => getLessons(ch.id))
  );

  const totalLessons     = chapterLessons.reduce((s, r) => s + r.lessons.length, 0);
  const completedLessons = chapterLessons.reduce(
    (s, r) => s + r.lessons.filter((l) => completedSet.has(l.id)).length,
    0
  );

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/dashboard/lms" className="hover:text-foreground transition-colors">
          دوره‌های LMS من
        </Link>
        <ChevronLeft className="w-4 h-4" />
        <span className="text-foreground font-medium">{course.title}</span>
      </div>

      {/* Course header */}
      <div className="border rounded-xl p-5 flex flex-col gap-3">
        <h1 className="text-2xl font-bold">{course.title}</h1>
        {course.instructor_name && (
          <p className="text-sm text-muted-foreground">مدرس: {course.instructor_name}</p>
        )}
        {course.description && (
          <p className="text-sm text-muted-foreground leading-relaxed">{course.description}</p>
        )}
        <CourseProgressBar completed={completedLessons} total={totalLessons} />
      </div>

      {/* Chapters */}
      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">فصل‌ها</h2>
        {chapters.chapters.length === 0 ? (
          <p className="text-muted-foreground text-sm">محتوایی برای این دوره هنوز اضافه نشده</p>
        ) : (
          chapters.chapters.map((ch, idx) => {
            const lessons         = chapterLessons[idx]?.lessons ?? [];
            const chCompleted     = lessons.filter((l) => completedSet.has(l.id)).length;
            const chTotal         = lessons.length;
            return (
              <Link
                key={ch.id}
                href={`/dashboard/lms/${courseSlug}/${ch.id}`}
                className="block border rounded-xl p-4 hover:shadow-md transition-shadow group"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground w-5">{idx + 1}</span>
                    <h3 className="font-medium group-hover:text-primary transition-colors">
                      {ch.title}
                    </h3>
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {chCompleted}/{chTotal} درس
                  </span>
                </div>
                {chTotal > 0 && (
                  <div className="mr-8">
                    <CourseProgressBar completed={chCompleted} total={chTotal} />
                  </div>
                )}
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
