import { getUserLmsCourses } from "@/data-layer/lms/user/getUserLmsCourses";
import { CourseProgressBar } from "@/features/lms/student/CourseProgressBar";
import Link from "next/link";
import {
  AlertCircle,
  ChevronLeft,
  GraduationCap,
  UserCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Metadata } from "next";
import { LmsCourseImage } from "@/components/LmsCourseImage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | دوره‌های آموزشی من" };

function isSafeCourseSlug(slug: unknown): slug is string {
  if (typeof slug !== "string") return false;
  const value = slug.trim();
  return (
    value.length > 0 &&
    !value.includes("/") &&
    !value.includes("\\") &&
    !value.includes("?") &&
    !value.includes("#")
  );
}

export default async function UserLmsCoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ access?: string }>;
}) {
  const courses = await getUserLmsCourses();
  const { access } = await searchParams;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <GraduationCap className="w-6 h-6" />
          دوره‌های آموزشی من
        </h1>
        <Link href="/dashboard/lms/profile">
          <Button variant="outline" size="sm">
            <UserCircle className="w-4 h-4 me-1" />
            پروفایل آموزشی
          </Button>
        </Link>
      </div>

      {access === "denied" && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            دسترسی آموزشی شما به این دوره فعال نیست. برای ورود، دسترسی آموزشی
            معتبر لازم است.
          </span>
        </div>
      )}

      {courses.length === 0 ? (
        <div className="border rounded-xl p-10 text-center text-muted-foreground">
          شما در هیچ دوره آموزشی ثبت‌نام نشده‌اید
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {courses.map((c) => {
            if (!isSafeCourseSlug(c.slug)) {
              console.error("lms_course_route_unavailable", {
                reason: "invalid_slug",
              });
              return (
                <div
                  key={c.enrollment_id}
                  className="rounded-xl border bg-muted/20 p-5"
                >
                  <h2 className="font-semibold">{c.title}</h2>
                  <p className="mt-2 text-sm text-muted-foreground">
                    ورود به این دوره در حال حاضر در دسترس نیست. لطفاً با
                    پشتیبانی تماس بگیرید.
                  </p>
                </div>
              );
            }

            const progressAvailable =
              Number.isFinite(c.completed_lessons) &&
              Number.isFinite(c.total_lessons);
            const cta = !progressAvailable
              ? "مشاهده دوره"
              : c.completed_lessons > 0
                ? "ادامه دوره"
                : "شروع دوره";

            return (
              <Link
                key={c.enrollment_id}
                href={`/dashboard/lms/${c.slug}`}
                className="group block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <div className="overflow-hidden rounded-xl border transition-shadow group-hover:shadow-md">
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
                        <p className="text-xs text-muted-foreground mt-0.5">
                          مدرس: {c.instructor_name}
                        </p>
                      )}
                    </div>
                    <CourseProgressBar
                      completed={c.completed_lessons}
                      total={c.total_lessons}
                    />
                    <span className="inline-flex min-h-10 items-center justify-between rounded-lg bg-primary/10 px-3 py-2 text-sm font-semibold text-primary">
                      {cta}
                      <ChevronLeft className="size-4" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
