import React, { Suspense } from "react";
import { CourseImage } from "@/components/CourseImage";
import { Clock, Users, User, CalendarRange } from "lucide-react";
import { getCourse } from "@/data-layer/course/getCourse";
import { notFound } from "next/navigation";
import AddToCartButton from "@/features/dashboard/profile/AddToCartButton";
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
    <div className="container sm:px-6 lg:px-8">
      <Suspense fallback={<div className="flex items-center justify-center min-h-[60vh]"><p className="text-xl">در حال بارگذاری...</p></div>}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 border-2 dark:border-gray-500 rounded-xl shadow-lg py-6 lg:py-10 px-4 lg:px-6">
          <div className="lg:col-span-1">
            <div className="relative aspect-square overflow-hidden rounded-xl">
              <CourseImage
                src={course.image}
                alt={course.title + " تصویر"}
                className="object-cover"
                priority
                sizes="(max-width: 639px) calc(100vw - 7.25rem), (max-width: 767px) calc(100vw - 10.25rem), (max-width: 1023px) calc(100vw - 23.25rem), calc((100vw - 29.25rem) / 3)"
              />
            </div>
          </div>

          <div className="lg:col-span-2 flex flex-col justify-between space-y-6">
            <span className="text-2xl sm:text-3xl font-bold mb-4">{course.title}</span>

            <p className="text-sm sm:text-base whitespace-pre-wrap text-muted-foreground leading-relaxed">{course.description}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { icon: User, label: "استاد", value: course.teacher },
                { icon: Clock, label: "مدت دوره", value: `${course.duration} ساعت` },
                { icon: Users, label: "تعداد دانشجویان", value: `${course.students} نفر` },
                { icon: CalendarRange, label: "تاریخ برگزاری", value: courseDate },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex items-center space-x-3 rtl:space-x-reverse">
                  <div className="p-3 rounded-full bg-primary/10"><Icon className="w-5 h-5 text-primary" /></div>
                  <div className="mr-5">
                    <p className="text-sm text-muted-foreground">{label}</p>
                    <p className="font-medium">{value}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex sm:flex-row items-start sm:items-center space-y-4 sm:space-y-0 sm:space-x-3 rtl:space-x-reverse mt-4">
              <div className="mr-3">
                <p className="text-lg sm:text-xl text-muted-foreground">قیمت دوره</p>
                <p className="font-medium text-lg sm:text-xl">{course.price.toLocaleString()} تومان</p>
                {course.status === "soon" && (
                  <p className="text-sm text-muted-foreground mt-1">تخفیف ویژه مخصوص شرکت ها در سبد خرید اعمال میگردد</p>
                )}
              </div>
            </div>

            <div className="pt-6">
              <AddToCartButton id={course.id} owned={owned} />
            </div>
          </div>
        </div>
      </Suspense>
    </div>
  );
}

export default page;
