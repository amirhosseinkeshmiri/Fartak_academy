import { getAllOrders } from "@/data-layer/admin/getAllOrders";
import { Button } from "@/components/ui/button";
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
export const metadata: Metadata = { title: "فرتاک ادمین | سفارشات" };

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const { status, page } = await searchParams;
  const result = await getAllOrders(status, page);
  const orders = result.items;
  const isMissingPage =
    result.total > 0 && result.page > result.totalPages;

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "فروش" }, { label: "سفارش‌ها" }]}
        title="سفارش‌ها"
        description="پیگیری سفارش‌های پرداخت‌شده و در انتظار"
        actions={<div className="text-sm text-muted-foreground">
          درآمد کل: <span className="font-bold text-green-600">{result.totalRevenue.toLocaleString()} تومان</span>
        </div>}
      />

      <AdminFilterBar summary={`${result.total.toLocaleString("fa-IR")} سفارش`}>
        {[
          { href: "/admin/orders", label: "همه", active: !status },
          {
            href: "/admin/orders?status=completed",
            label: "پرداخت‌شده",
            active: status === "completed",
          },
          {
            href: "/admin/orders?status=pending",
            label: "در انتظار",
            active: status === "pending",
          },
        ].map((filter) => (
          <Button
            key={filter.href}
            asChild
            size="sm"
            variant={filter.active ? "default" : "outline"}
          >
            <Link
              href={filter.href}
              aria-current={filter.active ? "page" : undefined}
            >
              {filter.label}
            </Link>
          </Button>
        ))}
      </AdminFilterBar>

      <AdminTableContainer label="سفارش‌ها">
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="p-3 text-right">کاربر</th>
              <th className="p-3 text-right">شماره تماس</th>
              <th className="p-3 text-right">مبلغ (تومان)</th>
              <th className="p-3 text-right">وضعیت</th>
              <th className="p-3 text-right">تعداد دوره</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => {
              return (
                <tr key={order.uuid} className="border-t hover:bg-muted/30 transition-colors">
                  <td className="p-3">
                    {order.first_name || order.last_name
                      ? `${order.first_name ?? ""} ${order.last_name ?? ""}`.trim()
                      : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="p-3 font-mono">{order.phone}</td>
                  <td className="p-3">
                    {order.pay ? Number(order.pay).toLocaleString() : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="p-3">
                    <AdminStatusBadge status={order.status} />
                  </td>
                  <td className="p-3">
                    {Array.isArray(order.courses_id) ? order.courses_id.length : 1}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {orders.length === 0 && (
          <AdminEmptyState
            title={
              isMissingPage
                ? "این صفحه از سفارش‌ها وجود ندارد"
                : "سفارشی در این وضعیت وجود ندارد"
            }
            description={
              isMissingPage
                ? "با دکمه قبلی به آخرین صفحه موجود برگردید."
                : "فیلتر دیگری را انتخاب کنید یا پس از ثبت سفارش‌های جدید دوباره این بخش را بررسی کنید."
            }
          />
        )}
      </AdminTableContainer>
      <AdminPagination
        page={result.page}
        totalPages={result.totalPages}
        pathname="/admin/orders"
        query={{ status }}
      />
    </AdminPage>
  );
}
