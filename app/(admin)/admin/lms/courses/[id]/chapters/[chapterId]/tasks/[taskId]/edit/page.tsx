import {
  adminGetTaskById,
  adminUpdateTask,
} from "@/data-layer/lms/tasks/adminLmsTasks";
import { Button } from "@/components/ui/button";
import { AdminSubmitButton } from "@/features/admin/ui/AdminSubmitButton";
import { DeleteTaskButton } from "@/features/lms/tasks/DeleteTaskButton";
import { TaskFileManager } from "@/features/lms/tasks/TaskFileManager";
import { getTaskFiles } from "@/data-layer/lms/tasks/getTaskFiles";
import { redirect, notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "فرتاک ادمین | ویرایش تکلیف" };

export default async function AdminEditTaskPage({
  params,
}: {
  params: Promise<{ id: string; chapterId: string; taskId: string }>;
}) {
  const { id: courseId, chapterId, taskId } = await params;

  const task = await adminGetTaskById(taskId);
  if (!task || task.chapter_id !== chapterId || task.course_id !== courseId)
    notFound();
  const taskFiles = await getTaskFiles(taskId);
  const serializableTaskFiles = taskFiles.map((file) => ({
    id: file.id,
    task_id: file.task_id,
    original_name: file.original_name,
    mime_type: file.mime_type,
    size_bytes: file.size_bytes,
    created_at: file.created_at,
  }));

  async function updateTask(fd: FormData) {
    "use server";
    const title = (fd.get("title") as string)?.trim();
    const description = (fd.get("description") as string)?.trim() || null;
    const dueDate = (fd.get("due_date") as string) || null;
    const maxScore = parseInt(fd.get("max_score") as string) || 100;
    if (!title) return;
    const result = await adminUpdateTask(taskId, {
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
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">ویرایش تکلیف</h1>
        <DeleteTaskButton taskId={taskId} />
      </div>

      <form action={updateTask} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">عنوان *</label>
          <input
            name="title"
            required
            defaultValue={task.title}
            className="border rounded-lg px-3 py-2 bg-background text-sm"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">توضیحات</label>
          <textarea
            name="description"
            rows={4}
            defaultValue={task.description ?? ""}
            className="border rounded-lg px-3 py-2 bg-background text-sm resize-none"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium">مهلت تحویل</label>
            <input
              name="due_date"
              type="datetime-local"
              defaultValue={
                task.due_date
                  ? task.due_date.replace(" ", "T").slice(0, 16)
                  : ""
              }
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
              defaultValue={task.max_score}
              className="border rounded-lg px-3 py-2 bg-background text-sm"
            />
          </div>
        </div>
        <div className="flex gap-2 pt-2">
          <AdminSubmitButton pendingLabel="در حال ذخیره...">
            ذخیره تغییرات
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
      <TaskFileManager taskId={taskId} initialFiles={serializableTaskFiles} />
    </div>
  );
}
