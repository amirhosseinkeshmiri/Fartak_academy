import { adminGetChaptersForCourse } from "@/data-layer/lms/chapters/adminLmsChapters";
import { adminGetLmsCourseById } from "@/data-layer/lms/courses/adminLmsCourses";
import { DeleteChapterButton } from "@/features/lms/admin/chapters/DeleteChapterButton";
import { MoveChapterButton } from "@/features/lms/admin/chapters/MoveChapterButton";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | فصل‌های دوره" };

export default async function AdminChaptersPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [course, chapters] = await Promise.all([
    adminGetLmsCourseById(id),
    adminGetChaptersForCourse(id),
  ]);

  if (!course) notFound();

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted-foreground mb-1">
            <Link href="/admin/lms/courses" className="hover:underline">
              توانا
            </Link>
            {" / "}
            <span>{course.title}</span>
          </p>
          <h1 className="text-2xl font-bold">فصل‌های دوره</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {chapters.length} فصل
          </p>
        </div>
        <Link href={`/admin/lms/courses/${id}/chapters/new`}>
          <Button>+ افزودن فصل</Button>
        </Link>
      </div>

      {/* Chapter Table */}
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="p-3 text-right w-12">#</th>
              <th className="p-3 text-right">عنوان فصل</th>
              <th className="p-3 text-right">استاد</th>
              <th className="p-3 text-right w-20">فایل‌ها</th>
              <th className="p-3 text-right">ترتیب</th>
              <th className="p-3 text-right">تکالیف</th>
              <th className="p-3 text-right">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {chapters.map((ch, idx) => (
              <tr
                key={ch.id}
                className="border-t hover:bg-muted/30 transition-colors"
              >
                <td className="p-3 text-muted-foreground">{idx + 1}</td>
                <td className="p-3 font-medium">
                  <div>{ch.title}</div>
                  {ch.description && (
                    <div className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                      {ch.description}
                    </div>
                  )}
                </td>
                <td className="p-3">
                  <p className="text-xs font-medium">
                    {ch.teacher_name ?? "هنوز تعیین نشده است"}
                  </p>
                  {course.commerce_course_id && (
                    <Link
                      href={`/admin/courses/${course.commerce_course_id}/team`}
                      className="mt-1 inline-block text-xs text-primary hover:underline"
                    >
                      مدیریت در تیم آموزشی
                    </Link>
                  )}
                </td>
                <td className="p-3 text-center">
                  <span className="text-muted-foreground text-xs">
                    {ch.file_count}
                  </span>
                </td>
                <td className="p-3">
                  <div className="flex items-center gap-0.5">
                    <MoveChapterButton
                      chapterId={ch.id}
                      courseId={id}
                      direction="up"
                      disabled={idx === 0}
                    />
                    <MoveChapterButton
                      chapterId={ch.id}
                      courseId={id}
                      direction="down"
                      disabled={idx === chapters.length - 1}
                    />
                  </div>
                </td>
                <td className="p-3">
                  <Link
                    href={`/admin/lms/courses/${id}/chapters/${ch.id}/tasks`}
                  >
                    <Button size="sm" variant="outline">
                      تکالیف
                    </Button>
                  </Link>
                </td>
                <td className="p-3">
                  <div className="flex gap-2">
                    <Link
                      href={`/admin/lms/courses/${id}/chapters/${ch.id}/edit`}
                    >
                      <Button size="sm" variant="outline">
                        ویرایش
                      </Button>
                    </Link>
                    <DeleteChapterButton
                      chapterId={ch.id}
                      courseId={id}
                      title={ch.title}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {chapters.length === 0 && (
          <p className="text-center text-muted-foreground py-10">
            هیچ فصلی برای این دوره ثبت نشده — از دکمه &quot;افزودن فصل&quot;
            شروع کنید
          </p>
        )}
      </div>
    </div>
  );
}
