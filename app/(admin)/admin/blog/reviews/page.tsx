import { adminGetAllReviews } from "@/data-layer/admin/adminBlog";
import { ReviewModeration } from "@/features/admin/blog/ReviewModeration";
import { Button } from "@/components/ui/button";
import { toShamsi } from "@/helper/toShamsi";
import Link from "next/link";
import type { Metadata } from "next";
import {
  AdminEmptyState,
  AdminFilterBar,
  AdminPage,
  AdminPageHeader,
  AdminStatusBadge,
  AdminTableContainer,
} from "@/features/admin/ui/AdminPage";
import { AdminPagination } from "@/features/admin/ui/AdminPagination";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | نظرات مقالات" };

const FILTERS = [
  { key: "pending", label: "در انتظار تأیید" },
  { key: "approved", label: "تأیید شده" },
  { key: "rejected", label: "رد شده" },
  { key: "all", label: "همه" },
] as const;

export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const { status, page } = await searchParams;
  const active = status ?? "pending";
  const result = await adminGetAllReviews(active, page);
  const reviews = result.items;
  const isMissingPage =
    result.total > 0 && result.page > result.totalPages;

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "وبلاگ", href: "/admin/blog" }, { label: "دیدگاه‌ها" }]}
        title="دیدگاه‌های وبلاگ"
        description="بررسی و مدیریت دیدگاه‌های ارسال‌شده برای نوشته‌ها"
        actions={
        <Button asChild variant="outline">
          <Link href="/admin/blog">نوشته‌ها</Link>
        </Button>
        }
      />

      <AdminFilterBar summary={`${result.total.toLocaleString("fa-IR")} دیدگاه`}>
        {FILTERS.map((f) => (
          <Button
            key={f.key}
            asChild
            size="sm"
            variant={active === f.key ? "default" : "outline"}
          >
            <Link
              href={`/admin/blog/reviews?status=${f.key}`}
              aria-current={active === f.key ? "page" : undefined}
            >
              {f.label}
            </Link>
          </Button>
        ))}
      </AdminFilterBar>

      <AdminTableContainer label="دیدگاه‌های وبلاگ">
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="p-3 text-right">مقاله</th>
              <th className="p-3 text-right">نام</th>
              <th className="p-3 text-right">امتیاز</th>
              <th className="p-3 text-right">نظر</th>
              <th className="p-3 text-right">وضعیت</th>
              <th className="p-3 text-right">تاریخ</th>
              <th className="p-3 text-right">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {reviews.map((r) => (
              <tr key={r.id} className="border-t hover:bg-muted/30 transition-colors align-top">
                <td className="p-3">
                  <Link href={`/blog/${r.post_id}`} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                    {r.post_title}
                  </Link>
                </td>
                <td className="p-3 font-medium">{r.name}</td>
                <td className="p-3">{"★".repeat(r.rating)}</td>
                <td className="p-3 max-w-xs whitespace-pre-line">{r.comment}</td>
                <td className="p-3">
                  <AdminStatusBadge status={r.status} />
                </td>
                <td className="p-3 text-muted-foreground">{toShamsi(r.created_at)}</td>
                <td className="p-3">
                  <ReviewModeration reviewId={String(r.id)} status={r.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {reviews.length === 0 && (
          <AdminEmptyState
            title={
              isMissingPage
                ? "این صفحه از دیدگاه‌ها وجود ندارد"
                : "دیدگاهی با این وضعیت وجود ندارد"
            }
            description={
              isMissingPage
                ? "با دکمه قبلی به آخرین صفحه موجود برگردید."
                : "فیلتر دیگری را انتخاب کنید یا پس از دریافت دیدگاه‌های جدید دوباره این بخش را بررسی کنید."
            }
          />
        )}
      </AdminTableContainer>
      <AdminPagination
        page={result.page}
        totalPages={result.totalPages}
        pathname="/admin/blog/reviews"
        query={{ status: active }}
      />
    </AdminPage>
  );
}
