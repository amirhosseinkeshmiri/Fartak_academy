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
import { AdminPagination } from "@/features/admin/ui/AdminPagination";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | مقالات" };

export default async function AdminBlogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page } = await searchParams;
  const result = await adminGetAllPosts(page);
  const posts = result.items;
  const isMissingPage =
    result.total > 0 && result.page > result.totalPages;

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "وبلاگ" }, { label: "نوشته‌ها" }]}
        title="نوشته‌های وبلاگ"
        description="ایجاد، ویرایش و انتشار محتوای وبلاگ فرتاک"
        actions={<>
          <Button asChild variant="outline">
            <Link href="/admin/blog/reviews">دیدگاه‌ها</Link>
          </Button>
          <Button asChild>
            <Link href="/admin/blog/new">نوشته جدید</Link>
          </Button>
        </>}
      />

      <AdminTableContainer label="نوشته‌های وبلاگ">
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
                  <AdminStatusBadge status={post.status} />
                </td>
                <td className="p-3 text-muted-foreground">{toShamsi(post.created_at)}</td>
                <td className="p-3">
                  <div className="flex gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/blog/${post.id}`} target="_blank" rel="noopener noreferrer">مشاهده</Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/admin/blog/${post.id}/edit`}>ویرایش</Link>
                    </Button>
                    <DeletePostButton postId={String(post.id)} postTitle={post.title} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {posts.length === 0 && (
          <AdminEmptyState
            title={
              isMissingPage
                ? "این صفحه از نوشته‌ها وجود ندارد"
                : "هنوز نوشته‌ای ایجاد نشده است"
            }
            description={
              isMissingPage
                ? "با دکمه قبلی به آخرین صفحه موجود برگردید."
                : "نخستین نوشته وبلاگ را ایجاد و برای انتشار آماده کنید."
            }
            action={!isMissingPage ? (
              <Button asChild>
                <Link href="/admin/blog/new">ایجاد نوشته</Link>
              </Button>
            ) : undefined}
          />
        )}
      </AdminTableContainer>
      <AdminPagination
        page={result.page}
        totalPages={result.totalPages}
        pathname="/admin/blog"
      />
    </AdminPage>
  );
}
