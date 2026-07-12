import { adminGetAllPosts } from "@/data-layer/admin/adminBlog";
import { DeletePostButton } from "@/features/admin/blog/DeletePostButton";
import { Button } from "@/components/ui/button";
import { toShamsi } from "@/helper/toShamsi";
import Link from "next/link";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | مقالات" };

export default async function AdminBlogPage() {
  const posts = await adminGetAllPosts();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">مدیریت وبلاگ</h1>
        <div className="flex gap-2">
          <Link href="/admin/blog/reviews">
            <Button variant="outline">مدیریت نظرات</Button>
          </Link>
          <Link href="/admin/blog/new">
            <Button>+ افزودن مقاله</Button>
          </Link>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="p-3 text-right">عنوان</th>
              <th className="p-3 text-right">دسته‌بندی</th>
              <th className="p-3 text-right">وضعیت</th>
              <th className="p-3 text-right">تاریخ</th>
              <th className="p-3 text-right">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {posts.map((post) => (
              <tr key={post.id} className="border-t hover:bg-muted/30 transition-colors">
                <td className="p-3 font-medium">{post.title}</td>
                <td className="p-3 text-muted-foreground">{post.category || "—"}</td>
                <td className="p-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      post.status === "published"
                        ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                        : "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
                    }`}
                  >
                    {post.status === "published" ? "منتشر شده" : "پیش‌نویس"}
                  </span>
                </td>
                <td className="p-3 text-muted-foreground">{toShamsi(post.created_at)}</td>
                <td className="p-3">
                  <div className="flex gap-2">
                    <Link href={`/blog/${post.id}`} target="_blank">
                      <Button size="sm" variant="outline">مشاهده</Button>
                    </Link>
                    <Link href={`/admin/blog/${post.id}/edit`}>
                      <Button size="sm" variant="outline">ویرایش</Button>
                    </Link>
                    <DeletePostButton postId={String(post.id)} postTitle={post.title} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {posts.length === 0 && (
          <p className="text-center text-muted-foreground py-10">هیچ مقاله‌ای یافت نشد</p>
        )}
      </div>
    </div>
  );
}
