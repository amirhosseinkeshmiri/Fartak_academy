import { getUserLmsCourses } from "@/data-layer/lms/user/getUserLmsCourses";
import { CourseProgressBar } from "@/features/lms/student/CourseProgressBar";
import Link from "next/link";
import { GraduationCap, UserCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Metadata } from "next";
import { LmsCourseImage } from "@/components/LmsCourseImage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | دوره‌های LMS من" };

export default async function UserLmsCoursesPage() {
  const courses = await getUserLmsCourses();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <GraduationCap className="w-6 h-6" />
          دوره‌های LMS من
        </h1>
        <Link href="/dashboard/lms/profile">
          <Button variant="outline" size="sm">
            <UserCircle className="w-4 h-4 me-1" />
            پروفایل LMS
          </Button>
        </Link>
      </div>

      {courses.length === 0 ? (
        <div className="border rounded-xl p-10 text-center text-muted-foreground">
          شما در هیچ دوره LMS ثبت‌نام نشده‌اید
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {courses.map((c) => (
            <Link key={c.enrollment_id} href={`/dashboard/lms/${c.slug}`} className="block group">
              <div className="border rounded-xl overflow-hidden hover:shadow-md transition-shadow">
                {c.image && (
                  <div className="relative w-full h-40">
                    <LmsCourseImage
                      src={c.image}
                      alt={c.title}
                      className="object-cover"
                      sizes="(max-width: 767px) calc(100vw - 5.125rem), calc((100vw - 19.5rem) / 2)"
                    />
                  </div>
                )}
                <div className="p-4 flex flex-col gap-3">
                  <div>
                    <h2 className="font-semibold group-hover:text-primary transition-colors">
                      {c.title}
                    </h2>
                    {c.instructor_name && (
                      <p className="text-xs text-muted-foreground mt-0.5">مدرس: {c.instructor_name}</p>
                    )}
                  </div>
                  <CourseProgressBar
                    completed={c.completed_lessons}
                    total={c.total_lessons}
                  />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
