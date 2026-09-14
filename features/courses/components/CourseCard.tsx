import { Button } from "@/components/ui/button";
import { CourseImage } from "@/components/CourseImage";
import { courseType } from "@/features/courses/types/course";
import { ChevronLeft, Clock, Users } from "lucide-react";
import Link from "next/link";
import React from "react";
import { COURSE_COMMERCIAL_STATUS_LABELS } from "@/lib/courseCommercialStatus";

function CourseCard({
  course,
  imageSizes,
  owned = false,
}: {
  course: courseType;
  imageSizes: string;
  owned?: boolean;
}) {
  const href = owned
    ? `/dashboard/courses/${course.href}`
    : `courses/${course.href}`;

  return (
    <Link href={href}>
      <div className="rounded-t-3xl shadow-lg hover:shadow-2xl overflow-hidden">
        <div className="px-4 pt-4">
          <span className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            {COURSE_COMMERCIAL_STATUS_LABELS[course.commercial_status]}
          </span>
        </div>
        <div className="w-full aspect-[4/4] relative">
          <CourseImage
            src={course.image}
            alt={course.title}
            className="object-cover object-top-left"
            sizes={imageSizes}
          />
        </div>
        <div className="p-4 sm:p-6 flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <h3 className="text-lg font-semibold truncate">{course.title}</h3>
            <p className="text-xs line-clamp-2">{course.description}</p>
          </div>
          <div className="hidden sm:flex flex-col sm:flex-row w-full">
            <div className="flex flex-1 gap-2 items-center">
              <Users size={18} />
              {course.students} دانشجو
            </div>
            <div className="flex flex-1 gap-2 items-center">
              <Clock size={18} />
              {course.duration} ساعت
            </div>
          </div>
          <div className="flex w-full justify-between items-center">
            <div className="flex sm:flex-row gap-3 w-full pt-4 sm:py-4 justify-between items-center border-t border-gray-200">
              <div className="text-md text-primary font-semibold truncate">
                {course.price.toLocaleString()} تومان
              </div>

              <Button>
                {owned ? "مشاهده دوره" : "ثبت نام"}
                <ChevronLeft />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}

export default CourseCard;
