import { teacherUpdateLesson, teacherDeleteLesson } from "@/data-layer/lms/teacher/teacherLessonCrud";
import { assertTeacherForChapter } from "@/utils/lmsRbac";
import { db } from "@/utils/db";
import { Button } from "@/components/ui/button";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "فرتاک | ویرایش درس" };

export default async function TeacherEditLessonPage({
  params,
}: { params: Promise<{ chapterId: string; lessonId: string }> }) {
  const { chapterId, lessonId } = await params;

  try {
    await assertTeacherForChapter(chapterId);
  } catch {
    redirect("/lms/teacher");
  }

  const row = await db.query(
    `SELECT id, title, content, duration_min FROM lms_lessons WHERE id = $1 AND chapter_id = $2`,
    [lessonId, chapterId]
  );
  if (!row.rows[0]) notFound();
  const lesson = row.rows[0];

  async function updateLesson(fd: FormData) {
    "use server";
    const title       = (fd.get("title") as string)?.trim();
    const content     = (fd.get("content") as string)?.trim() || null;
    const durationMin = parseInt(fd.get("duration_min") as string) || null;
    if (!title) return;
    await teacherUpdateLesson(lessonId, chapterId, { title, content, durationMin });
    redirect(`/lms/teacher/chapters/${chapterId}`);
  }

  async function deleteLesson() {
    "use server";
    await teacherDeleteLesson(lessonId, chapterId);
    redirect(`/lms/teacher/chapters/${chapterId}`);
  }

  return (
    <div className="flex flex-col gap-6 max-w-xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">ویرایش درس</h1>
        <form action={deleteLesson}>
          <Button
            type="submit"
            variant="destructive"
            size="sm"
            onClick={(e) => {
              if (!confirm("درس حذف شود؟")) e.preventDefault();
            }}
          >
            حذف درس
          </Button>
        </form>
      </div>

      <form action={updateLesson} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">عنوان درس *</label>
          <input
            name="title"
            required
            defaultValue={lesson.title}
            className="border rounded-lg px-3 py-2 bg-background text-sm"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">محتوا / توضیحات</label>
          <textarea
            name="content"
            rows={5}
            defaultValue={lesson.content ?? ""}
            className="border rounded-lg px-3 py-2 bg-background text-sm resize-none"
          />
        </div>
        <div className="flex flex-col gap-1 w-40">
          <label className="text-sm font-medium">مدت (دقیقه)</label>
          <input
            name="duration_min"
            type="number"
            min={1}
            max={600}
            defaultValue={lesson.duration_min ?? ""}
            className="border rounded-lg px-3 py-2 bg-background text-sm"
          />
        </div>
        <div className="flex gap-2 pt-2">
          <Button type="submit">ذخیره</Button>
          <Link href={`/lms/teacher/chapters/${chapterId}`}>
            <Button type="button" variant="outline">انصراف</Button>
          </Link>
        </div>
      </form>
    </div>
  );
}
