import { adminGetAllReviews } from "@/data-layer/admin/adminBlog";
import { ReviewModeration } from "@/features/admin/blog/ReviewModeration";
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
export const metadata: Metadata = { title: "فرتاک ادمین | نظرات مقالات" };

const FILTERS = [
  { key: "pending", label: "در انتظار تأیید" },
  { key: "approved", label: "تأیید شده" },
  { key: "rejected", label: "رد شده" },
  { key: "all", label: "همه" },
] as const;

const STATUS_LABEL: Record<string, string> = {
  pending: "در انتظار",
  approved: "تأیید شده",
  rejected: "رد شده",
};

export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const active = status ?? "pending";
  const reviews = await adminGetAllReviews(active);

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "وبلاگ", href: "/admin/blog" }, { label: "دیدگاه‌ها" }]}
        title="دیدگاه‌های وبلاگ"
        description="بررسی و مدیریت دیدگاه‌های ارسال‌شده برای نوشته‌ها"
        actions={
        <Link href="/admin/blog">
          <Button variant="outline">نوشته‌ها</Button>
        </Link>
        }
      />

      <div className="flex gap-2 flex-wrap">
        {FILTERS.map((f) => (
          <Link key={f.key} href={`/admin/blog/reviews?status=${f.key}`}>
            <Button size="sm" variant={active === f.key ? "default" : "outline"}>
              {f.label}
            </Button>
          </Link>
        ))}
      </div>

      <AdminTableContainer>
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
                  <Link href={`/blog/${r.post_id}`} target="_blank" className="text-blue-600 hover:underline">
                    {r.post_title}
                  </Link>
                </td>
                <td className="p-3 font-medium">{r.name}</td>
                <td className="p-3">{"★".repeat(r.rating)}</td>
                <td className="p-3 max-w-xs whitespace-pre-line">{r.comment}</td>
                <td className="p-3">
                  <AdminStatusBadge status={r.status}>
                    {STATUS_LABEL[r.status] ?? r.status}
                  </AdminStatusBadge>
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
          <AdminEmptyState title="دیدگاهی با این وضعیت یافت نشد" />
        )}
      </AdminTableContainer>
    </AdminPage>
  );
}
