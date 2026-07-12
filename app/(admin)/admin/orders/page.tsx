import { getAllOrders } from "@/data-layer/admin/getAllOrders";
import { Button } from "@/components/ui/button";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | سفارشات" };

const STATUS_MAP: Record<string, { label: string; class: string }> = {
  completed: { label: "پرداخت شده", class: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" },
  pending:   { label: "در انتظار",   class: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400" },
};

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const orders = await getAllOrders(status);

  const totalRevenue = orders
    .filter((o) => o.status === "completed")
    .reduce((sum, o) => sum + Number(o.pay ?? 0), 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">سفارشات</h1>
        <div className="text-sm text-muted-foreground">
          درآمد کل: <span className="font-bold text-green-600">{totalRevenue.toLocaleString()} تومان</span>
        </div>
      </div>

      <div className="flex gap-2">
        <a href="/admin/orders">
          <Button size="sm" variant={!status ? "default" : "outline"}>همه</Button>
        </a>
        <a href="/admin/orders?status=completed">
          <Button size="sm" variant={status === "completed" ? "default" : "outline"}>
            پرداخت شده
          </Button>
        </a>
        <a href="/admin/orders?status=pending">
          <Button size="sm" variant={status === "pending" ? "default" : "outline"}>
            در انتظار
          </Button>
        </a>
      </div>

      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="p-3 text-right">شماره سفارش</th>
              <th className="p-3 text-right">کاربر</th>
              <th className="p-3 text-right">شماره تماس</th>
              <th className="p-3 text-right">مبلغ (تومان)</th>
              <th className="p-3 text-right">وضعیت</th>
              <th className="p-3 text-right">تعداد دوره</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => {
              const statusInfo = STATUS_MAP[order.status] ?? {
                label: order.status,
                class: "bg-gray-100 text-gray-700",
              };
              return (
                <tr key={order.uuid} className="border-t hover:bg-muted/30 transition-colors">
                  <td className="p-3 font-mono text-xs">{order.uuid.slice(0, 8)}…</td>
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
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusInfo.class}`}>
                      {statusInfo.label}
                    </span>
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
          <p className="text-center text-muted-foreground py-10">هیچ سفارشی یافت نشد</p>
        )}
      </div>
    </div>
  );
}
