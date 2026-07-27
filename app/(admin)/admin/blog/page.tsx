import { adminGetAllPosts } from "@/data-layer/admin/adminBlog";
import { DeletePostButton } from "@/features/admin/blog/DeletePostButton";
import { Button } from "@/components/ui/button";
import { toShamsi } from "@/helper/toShamsi";
import Link from "next/link";
import type { Metadata } from "next";
import {
  AdminEmptyState,
  AdminPage,
  AdminPageHeader,
  AdminStatusBadge,
  AdminTableContainer,
} from "@/features/admin/ui/AdminPage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | مقالات" };

export default async function AdminBlogPage() {
  const posts = await adminGetAllPosts();

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "وبلاگ" }, { label: "نوشته‌ها" }]}
        title="نوشته‌های وبلاگ"
        description="ایجاد، ویرایش و انتشار محتوای وبلاگ فرتاک"
        actions={<>
          <Link href="/admin/blog/reviews">
            <Button variant="outline">دیدگاه‌ها</Button>
          </Link>
          <Link href="/admin/blog/new">
            <Button>+ نوشته جدید</Button>
          </Link>
        </>}
      />

      <AdminTableContainer>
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
                  <AdminStatusBadge status={post.status}>
                    {post.status === "published" ? "منتشر شده" : "پیش‌نویس"}
                  </AdminStatusBadge>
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
          <AdminEmptyState
            title="هنوز نوشته‌ای ایجاد نشده است"
            description="نخستین نوشته وبلاگ را ایجاد و برای انتشار آماده کنید."
            action={
              <Link href="/admin/blog/new">
                <Button>ایجاد نوشته</Button>
              </Link>
            }
          />
        )}
      </AdminTableContainer>
    </AdminPage>
  );
}
