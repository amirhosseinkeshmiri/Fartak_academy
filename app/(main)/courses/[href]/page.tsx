import React, { Suspense } from "react";
import { CourseImage } from "@/components/CourseImage";
import { Button } from "@/components/ui/button";
import { Clock, Users, User, CalendarRange } from "lucide-react";
import { getCourse } from "@/data-layer/course/getCourse";
import { notFound } from "next/navigation";
import Link from "next/link";
import { toShamsi } from "@/helper/toShamsi";
import { getSession } from "@/data-layer/user/getSession";
import { userHasCourse } from "@/lib/courseOwnership";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ href: string }>;
}) {
  const { href } = await params;
  const data = await getCourse(href);
  if (!data.coursesdata) return { title: "خطا | فرتاک" };
  return { title: `${data.coursesdata.title} | فرتاک` };
}

async function page({ params }: { params: Promise<{ href: string }> }) {
  const { href } = await params;
  const data = await getCourse(href);

  if (!data.coursesdata) notFound();
  const course = data.coursesdata;
  const courseDate = toShamsi(course.display_course_date);
  const session = await getSession();
  const owned = session
    ? await userHasCourse(session.user_id, course.id)
    : false;

  return (
    <div className="container mx-auto mt-10 px-4 sm:px-20 py-10">
      <Suspense fallback={<div className="flex items-center justify-center min-h-[60vh]"><p className="text-xl">در حال بارگذاری...</p></div>}>
        <div className="grid mt-10 grid-cols-1 border-2 dark:border-gray-500 gap-6 rounded-xl shadow-lg p-4 lg:grid-cols-3 lg:gap-8 lg:p-6">
          <div className="lg:col-span-1 relative w-full rounded-xl overflow-hidden aspect-square">
            <CourseImage
              src={course.image}
              alt={course.title + " تصویر"}
              className="object-cover"
              priority
              sizes="(max-width: 639px) calc(100vw - 4.25rem), (max-width: 767px) 444px, (max-width: 1023px) 572px, (max-width: 1279px) 249px, (max-width: 1535px) 335px, 420px"
            />
          </div>

          <div className="lg:col-span-2 flex flex-col justify-between space-y-4">
            <h1 className="text-2xl leading-12 sm:text-3xl font-bold">{course.title}</h1>
            <p className="text-sm sm:text-base whitespace-pre-wrap text-muted-foreground leading-relaxed">{course.description}</p>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              {[
                { icon: User, label: "استاد", value: course.teacher },
                { icon: Clock, label: "مدت دوره", value: `${course.duration} ساعت` },
                { icon: Users, label: "تعداد دانشجویان", value: `${course.students} نفر` },
                { icon: CalendarRange, label: "تاریخ برگزاری", value: courseDate },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex items-center space-x-3 rtl:space-x-reverse">
                  <div className="p-3 rounded-full bg-primary/10"><Icon className="w-5 h-5 text-primary" /></div>
                  <div className="mr-3">
                    <p className="text-xs sm:text-sm text-muted-foreground">{label}</p>
                    <p className="font-medium text-sm sm:text-base">{value}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center space-x-3 rtl:space-x-reverse">
              <div className="mr-3">
                <p className="text-lg sm:text-xl text-muted-foreground">قیمت دوره</p>
                <p className="font-medium text-lg sm:text-xl">{course.price.toLocaleString()} تومان</p>
                {course.status === "soon" && <p>تخفیف ویژه مخصوص شرکت ها در سبد خرید اعمال میگردد</p>}
              </div>
            </div>

            <div className="pt-4">
              <Link href={`/dashboard/courses/${course.href}`}>
                <Button size="lg" className="w-full sm:w-auto">
                  {owned ? "مشاهده دوره" : "ثبت نام در دوره"}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </Suspense>
    </div>
  );
}

export default page;
