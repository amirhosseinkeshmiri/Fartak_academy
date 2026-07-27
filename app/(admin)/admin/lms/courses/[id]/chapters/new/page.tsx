import { adminCreateChapter } from "@/data-layer/lms/chapters/adminLmsChapters";
import { ChapterForm } from "@/features/lms/admin/chapters/ChapterForm";
import { redirect } from "next/navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | فصل جدید" };

export default async function NewChapterPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  async function createAction(formData: FormData) {
    "use server";
    const result = await adminCreateChapter({
      course_id:   formData.get("course_id")   as string,
      title:       formData.get("title")       as string,
      description: formData.get("description") as string,
    });
    if (!result.success) throw new Error(result.message);
    redirect(`/admin/lms/courses/${id}/chapters`);
  }

  return (
    <ChapterForm
      courseId={id}
      action={createAction}
      cancelHref={`/admin/lms/courses/${id}/chapters`}
      heading="افزودن فصل جدید"
      submitLabel="ذخیره فصل"
    />
  );
}
