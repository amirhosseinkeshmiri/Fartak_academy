import { adminCreateLmsCourse } from "@/data-layer/lms/courses/adminLmsCourses";
import { LmsCourseNewForm } from "@/features/lms/admin/courses/LmsCourseNewForm";
import { redirect } from "next/navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | دوره آموزشی جدید" };

export default function NewLmsCoursePage() {
  async function createAction(formData: FormData) {
    "use server";
    const result = await adminCreateLmsCourse({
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

  return <LmsCourseNewForm createAction={createAction} />;
}
