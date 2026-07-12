import { teacherCreateLesson } from "@/data-layer/lms/teacher/teacherLessonCrud";
import { assertTeacherForChapter } from "@/utils/lmsRbac";
import { db } from "@/utils/db";
import { Button } from "@/components/ui/button";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "فرتاک | درس جدید" };

export default async function TeacherNewLessonPage({
  params,
}: { params: Promise<{ chapterId: string }> }) {
  const { chapterId } = await params;

  try {
    await assertTeacherForChapter(chapterId);
  } catch {
    redirect("/lms/teacher");
  }

  const row = await db.query(
    `SELECT ch.title, lc.title AS course_title
       FROM lms_chapters ch JOIN lms_courses lc ON lc.id = ch.course_id
      WHERE ch.id = $1`,
    [chapterId]
  );
  if (!row.rows[0]) notFound();
  const chapter = row.rows[0];

  async function createLesson(fd: FormData) {
    "use server";
    const title       = (fd.get("title") as string)?.trim();
    const content     = (fd.get("content") as string)?.trim() || null;
    const durationMin = parseInt(fd.get("duration_min") as string) || null;
    if (!title) return;
    await teacherCreateLesson(chapterId, { title, content, durationMin });
    redirect(`/lms/teacher/chapters/${chapterId}`);
  }

  return (
    <div className="flex flex-col gap-6 max-w-xl">
      <div>
        <h1 className="text-2xl font-bold">درس جدید</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {chapter.title} — {chapter.course_title}
        </p>
      </div>

      <form action={createLesson} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">عنوان درس *</label>
          <input
            name="title"
            required
            placeholder="عنوان درس"
            className="border rounded-lg px-3 py-2 bg-background text-sm"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">محتوا / توضیحات</label>
          <textarea
            name="content"
            rows={5}
            placeholder="توضیحات درس یا لینک ویدیو..."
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
            placeholder="مثلاً ۳۰"
            className="border rounded-lg px-3 py-2 bg-background text-sm"
          />
        </div>
        <div className="flex gap-2 pt-2">
          <Button type="submit">ایجاد درس</Button>
          <Link href={`/lms/teacher/chapters/${chapterId}`}>
            <Button type="button" variant="outline">انصراف</Button>
          </Link>
        </div>
      </form>
    </div>
  );
}
