import { adminCreateTask } from "@/data-layer/lms/tasks/adminLmsTasks";
import { db } from "@/utils/db";
import { Button } from "@/components/ui/button";
import { AdminSubmitButton } from "@/features/admin/ui/AdminSubmitButton";
import { redirect, notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "فرتاک ادمین | تکلیف جدید" };

export default async function AdminNewTaskPage({
  params,
}: {
  params: Promise<{ id: string; chapterId: string }>;
}) {
  const { id: courseId, chapterId } = await params;

  const chapterRow = await db.query(
    `SELECT ch.title, lc.title AS course_title
       FROM lms_chapters ch JOIN lms_courses lc ON lc.id = ch.course_id
      WHERE ch.id = $1 AND ch.course_id = $2`,
    [chapterId, courseId],
  );
  if (!chapterRow.rows[0]) notFound();
  const chapter = chapterRow.rows[0];

  async function createTask(fd: FormData) {
    "use server";
    const title = (fd.get("title") as string)?.trim();
    const description = (fd.get("description") as string)?.trim() || null;
    const dueDate = (fd.get("due_date") as string) || null;
    const maxScore = parseInt(fd.get("max_score") as string) || 100;
    if (!title) return;
    const result = await adminCreateTask({
      chapterId,
      title,
      description,
      dueDate,
      maxScore,
    });
    if (!result.success) throw new Error(result.message);
    redirect(`/admin/lms/courses/${courseId}/chapters/${chapterId}/tasks`);
  }

  return (
    <div className="flex flex-col gap-6 max-w-xl">
      <div>
        <h1 className="text-2xl font-bold">تکلیف جدید</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {chapter.title} — {chapter.course_title}
        </p>
      </div>

      <form action={createTask} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">عنوان *</label>
          <input
            name="title"
            required
            className="border rounded-lg px-3 py-2 bg-background text-sm"
            placeholder="عنوان تکلیف"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">توضیحات</label>
          <textarea
            name="description"
            rows={4}
            className="border rounded-lg px-3 py-2 bg-background text-sm resize-none"
            placeholder="دستورالعمل تکلیف..."
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium">مهلت تحویل</label>
            <input
              name="due_date"
              type="datetime-local"
              className="border rounded-lg px-3 py-2 bg-background text-sm"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium">نمره کامل</label>
            <input
              name="max_score"
              type="number"
              min={1}
              max={1000}
              defaultValue={100}
              className="border rounded-lg px-3 py-2 bg-background text-sm"
            />
          </div>
        </div>
        <div className="flex gap-2 pt-2">
          <AdminSubmitButton pendingLabel="در حال ذخیره...">
            ایجاد تکلیف
          </AdminSubmitButton>
          <Button asChild type="button" variant="outline">
            <Link
              href={`/admin/lms/courses/${courseId}/chapters/${chapterId}/tasks`}
            >
              انصراف
            </Link>
          </Button>
        </div>
      </form>
    </div>
  );
}
