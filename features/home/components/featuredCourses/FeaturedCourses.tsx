import { Button } from "@/components/ui/button";
import CourseCard from "@/features/courses/components/CourseCard";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import React from "react";
import { courseType } from "@/features/courses/types/course";
import { getCourses } from "@/data-layer/course/getCourses";
import { getSession } from "@/data-layer/user/getSession";
import { getOwnedCourseIds } from "@/lib/courseOwnership";

const FEATURED_IMAGE_SIZES =
  "(max-width: 639px) 90vw, " +
  "(max-width: 1023px) 80vw, calc(20vw - 15px)";

async function FeaturedCourses() {
  const data = await getCourses(4);
  const courses = data.coursesdata ?? [];
  const session = await getSession();
  const ownedCourseIds = session
    ? await getOwnedCourseIds(
        session.user_id,
        courses.map((course) => course.id),
      )
    : new Set<string>();

  return (
    <div className="flex flex-col items-center gap-10">
      <div className="flex flex-col items-center">
        <h1>دوره های محبوب</h1>
        <p className="text-center">
          محبوب ترین دوره هایی که توسط متخصصان صنعت برگزار شده اند.
        </p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        {courses.map((course: courseType, index: number) => (
          <CourseCard
            key={index}
            course={course}
            imageSizes={FEATURED_IMAGE_SIZES}
            owned={ownedCourseIds.has(course.id)}
          />
        ))}
      </div>
      <div>
        <Link href={"/courses"}>
          <Button variant={"outline"} className="flex items-center gap-2">
            <span>مشاهده تمام دوره ها</span>
            <ArrowLeft />
          </Button>
        </Link>
      </div>
    </div>
  );
}

export default FeaturedCourses;
