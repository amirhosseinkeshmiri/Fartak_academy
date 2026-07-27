import { adminGetChapterById, adminUpdateChapter } from "@/data-layer/lms/chapters/adminLmsChapters";
import { ChapterForm } from "@/features/lms/admin/chapters/ChapterForm";
import { ChapterFileManager } from "@/features/lms/admin/chapters/ChapterFileManager";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | ویرایش فصل" };

export default async function EditChapterPage({
  params,
}: {
  params: Promise<{ id: string; chapterId: string }>;
}) {
  const { id, chapterId } = await params;
  const chapter = await adminGetChapterById(chapterId);
  if (!chapter) notFound();

  async function updateAction(formData: FormData) {
    "use server";
    const result = await adminUpdateChapter(chapterId, id, {
      title:       formData.get("title")       as string,
      description: formData.get("description") as string,
    });
    if (!result.success) throw new Error(result.message);
    redirect(`/admin/lms/courses/${id}/chapters`);
  }

  return (
    <div className="flex flex-col gap-8 max-w-2xl">
      <ChapterForm
        courseId={id}
        defaultValues={{ title: chapter.title, description: chapter.description ?? "" }}
        action={updateAction}
        cancelHref={`/admin/lms/courses/${id}/chapters`}
        heading="ویرایش فصل"
        submitLabel="ذخیره تغییرات"
      />

      {/* File management section */}
      <div className="border rounded-xl p-6">
        <ChapterFileManager chapterId={chapterId} />
      </div>
    </div>
  );
}
