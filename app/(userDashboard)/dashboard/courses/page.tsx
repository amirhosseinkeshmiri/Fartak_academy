import CourseCard from "@/features/courses/components/CourseCard";
import { courseType } from "@/features/courses/types/course";
import { getCourses } from "@/data-layer/course/getCourses";
import React from "react";
import { getSession } from "@/data-layer/user/getSession";
import { getOwnedCourseIds } from "@/lib/courseOwnership";

const DASHBOARD_CATALOG_IMAGE_SIZES =
  "(max-width: 767px) calc(100vw - 7rem), (max-width: 1023px) calc((100vw - 21.5rem) / 2), calc((100vw - 24.5rem) / 4)";

export const metadata = {
  title: "پنل کاربری | دوره‌ها",
  description: "صفحه دوره‌ها در پنل کاربری",
};

async function page() {
  const res = await getCourses();
  if (res.status >= 400 || !res.coursesdata) {
    return <div>خطا در دریافت اطلاعات</div>;
  }
  const courses = res.coursesdata;
  const session = await getSession();
  const ownedCourseIds = session
    ? await getOwnedCourseIds(
        session.user_id,
        courses.map((course) => course.id),
      )
    : new Set<string>();

  return (
    <div className="container mx-auto px-4">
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
                imageSizes={DASHBOARD_CATALOG_IMAGE_SIZES}
                owned={ownedCourseIds.has(course.id)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default page;
