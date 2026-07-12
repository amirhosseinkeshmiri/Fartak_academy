import { getTeacherChapters } from "@/data-layer/lms/rbac/getTeacherChapters";
import { requireTeacher } from "@/utils/authGuard";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | کارنامه" };

export default async function TeacherGradebookIndexPage() {
  await requireTeacher();
  const { chapters } = await getTeacherChapters();

  return (
    <div className="flex flex-col gap-6 max-w-xl">
      <h1 className="text-2xl font-bold">کارنامه</h1>
      <p className="text-sm text-muted-foreground">یک فصل را انتخاب کنید تا نمرات دانشجویان را ببینید.</p>

      {chapters.length === 0 ? (
        <p className="text-muted-foreground">هنوز فصلی تخصیص نیافته</p>
      ) : (
        <div className="border rounded-xl divide-y">
          {chapters.map((ch) => (
            <div key={ch.id} className="px-4 py-3 flex items-center justify-between">
              <div>
                <p className="font-medium text-sm">{ch.title}</p>
                <p className="text-xs text-muted-foreground">{ch.course_title}</p>
              </div>
              <Link href={`/lms/teacher/chapters/${ch.id}/gradebook`}>
                <Button size="sm" variant="outline">مشاهده کارنامه</Button>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
