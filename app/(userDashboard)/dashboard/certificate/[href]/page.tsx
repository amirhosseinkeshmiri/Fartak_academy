import { saveCertificate } from "@/data-layer/cart/saveCertificate";
import { getCourse } from "@/data-layer/course/getCourse";
import { getUser } from "@/data-layer/user/getUser";
import { getUserCourses } from "@/data-layer/user/getUserCourses";
import Certificate from "@/features/dashboard/certificate/Certificate";
import { userCertificateInput } from "@/features/dashboard/certificate/certificateInput";
import { notFound } from "next/navigation";
import React from "react";

export default async function page({
  params,
}: {
  params: Promise<{ href: string }>;
}) {
  const { href } = await params;
  const courseResult = await getCourse(href);
  const user = await getUser();

  if (!user || !courseResult.coursesdata) {
    notFound();
  }

  const course = courseResult.coursesdata;
  const userCourses = await getUserCourses();
  const isEnrolled = userCourses.some((uc) => uc.courses.id === course.id);

  if (!isEnrolled) {
    return (
      <div className="text-center py-20">
        شما مجوز لازم برای گواهینامه این دوره را ندارید.
      </div>
    );
  }

  const certificateId = await saveCertificate({
    course_id: course.id,
    user_id: user.user_id,
  });

  return (
    <Certificate input={userCertificateInput(user, course, certificateId)} />
  );
}
