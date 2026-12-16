import { adminGetCourseById, adminUpdateCourse } from "@/data-layer/admin/adminCourses";
import { CourseEditForm } from "@/features/admin/courses/CourseEditForm";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | ویرایش دوره" };

export default async function EditCoursePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const course = await adminGetCourseById(id);
  if (!course) notFound();

  async function updateAction(formData: FormData) {
    "use server";
    const { id: courseId } = await params;
    const result = await adminUpdateCourse(courseId, {
      title:       formData.get("title") as string,
      title_en:    formData.get("title_en") as string,
      description: formData.get("description") as string,
      teacher:     formData.get("teacher") as string,
      image:       formData.get("image") as string,
      price:       Number(formData.get("price")),
      status:      formData.get("status") as string,
      commercial_status: formData.get("commercial_status") as "in_progress" | "offline_purchase",
      duration:    Number(formData.get("duration")),
      href:        formData.get("href") as string,
      sign_href:   formData.get("sign_href") as string,
      spot_license: formData.get("spot_license") as string,
      display_student_count: Number(formData.get("display_student_count")),
      display_course_date: formData.get("display_course_date") as string,
    });
    if (!result.success) throw new Error(result.message);
    redirect("/admin/courses");
  }

  return <CourseEditForm course={course} updateAction={updateAction} />;
}
