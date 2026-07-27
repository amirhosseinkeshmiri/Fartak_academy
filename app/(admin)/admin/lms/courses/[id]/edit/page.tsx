import { adminGetLmsCourseById, adminUpdateLmsCourse } from "@/data-layer/lms/courses/adminLmsCourses";
import {
  adminGetCourseTeacher,
  adminGetCourseTeacherCandidates,
} from "@/data-layer/lms/assignments/courseTeacherAssignments";
import { LmsCourseEditForm } from "@/features/lms/admin/courses/LmsCourseEditForm";
import { CourseTeacherAssignment } from "@/features/lms/admin/courses/CourseTeacherAssignment";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | ویرایش دوره آموزشی" };

export default async function EditLmsCoursePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [course, courseTeacher, teacherCandidates] = await Promise.all([
    adminGetLmsCourseById(id),
    adminGetCourseTeacher(id),
    adminGetCourseTeacherCandidates(),
  ]);
  if (!course) notFound();

  async function updateAction(formData: FormData) {
    "use server";
    const result = await adminUpdateLmsCourse(id, {
      slug:            formData.get("slug")            as string,
      title:           formData.get("title")           as string,
      title_en:        formData.get("title_en")        as string,
      description:     formData.get("description")     as string,
      image:           formData.get("image")           as string,
      price:           Number(formData.get("price")),
      status:          formData.get("status")          as string,
      instructor_name: formData.get("instructor_name") as string,
      instructor_bio:  formData.get("instructor_bio")  as string,
    });
    if (!result.success) throw new Error(result.message);
    redirect("/admin/lms/courses");
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <LmsCourseEditForm course={course} updateAction={updateAction} />
      <CourseTeacherAssignment
        courseId={id}
        initialAssignment={courseTeacher}
        candidates={teacherCandidates}
      />
    </div>
  );
}
