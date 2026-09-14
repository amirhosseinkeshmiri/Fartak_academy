import React from "react";
import CourseCard from "@/features/courses/components/CourseCard";
import { courseType } from "@/features/courses/types/course";
import { Metadata } from "next";
import { getCourses } from "@/data-layer/course/getCourses";
import { getSession } from "@/data-layer/user/getSession";
import { getOwnedCourseIds } from "@/lib/courseOwnership";

export const dynamic = "force-dynamic";

const CATALOG_IMAGE_SIZES =
  "(max-width: 639px) calc(100vw - 2rem), " +
  "(max-width: 767px) 608px, " +
  "(max-width: 1023px) 356px, " +
  "(max-width: 1279px) 230px, " +
  "(max-width: 1535px) 294px, 358px";

export const metadata: Metadata = {
  title: "فرتاک - دوره‌ها",
  description:
    "دوره‌های آنلاین برنامه‌نویسی، طراحی و مهارت‌های فنی با اساتید فرتاک",
  openGraph: {
    title: "دوره‌های فرتاک",
    description: "یادگیری مهارت‌های جدید با دوره‌های فرتاک",
    url: "https://academy.fartaksfp.com/courses",
    siteName: "فرتاک",
    type: "website",
  },
};

async function Page() {
  const data = await getCourses();
  const courses = data.coursesdata ?? [];
  const session = await getSession();
  const ownedCourseIds = session
    ? await getOwnedCourseIds(
        session.user_id,
        courses.map((course) => course.id),
      )
    : new Set<string>();

  return (
    <div className="container mx-auto py-30 px-4">
      {/* <div className="mb-8">
        <SearchBar />
      </div> */}
      <div className="flex flex-col lg:flex-row gap-8">
        {/* <div className="lg:order-2">
          <Sidebar />
        </div> */}
        <div className="flex-1 lg:order-1">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {courses.map((course: courseType, index: number) => (
              <CourseCard
                key={index}
                course={course}
                imageSizes={CATALOG_IMAGE_SIZES}
                owned={ownedCourseIds.has(course.id)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Page;
