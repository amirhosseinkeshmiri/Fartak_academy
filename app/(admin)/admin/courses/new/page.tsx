import { adminCreateCourse } from "@/data-layer/admin/adminCourses";
import { CourseNewForm } from "@/features/admin/courses/CourseNewForm";
import { redirect } from "next/navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | دوره جدید" };

export default function NewCoursePage() {
  async function createCourseAction(formData: FormData) {
    "use server";
    const result = await adminCreateCourse({
      title:       formData.get("title")       as string,
      title_en:    formData.get("title_en")    as string,
      description: formData.get("description") as string,
      teacher:     formData.get("teacher")     as string,
      image:       formData.get("image")       as string,
      price:       Number(formData.get("price")),
      status:      formData.get("status")      as string,
      commercial_status: formData.get("commercial_status") as "in_progress" | "offline_purchase",
      duration:    Number(formData.get("duration")),
      href:        formData.get("href")        as string,
      sign_href:   formData.get("sign_href")   as string,
      spot_license: formData.get("spot_license") as string,
      display_student_count: Number(formData.get("display_student_count")),
      display_course_date: formData.get("display_course_date") as string,
    });
    if (!result.success) throw new Error(result.message);
    redirect("/admin/courses");
  }

  return <CourseNewForm createAction={createCourseAction} />;
}
