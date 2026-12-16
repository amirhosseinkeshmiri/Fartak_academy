import { getAllDiscounts } from "@/data-layer/admin/getAllDiscounts";
import { createDiscount } from "@/data-layer/admin/createDiscount";
import { Button } from "@/components/ui/button";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import {
  AdminCard,
  AdminEmptyState,
  AdminPage,
  AdminPageHeader,
  AdminTableContainer,
} from "@/features/admin/ui/AdminPage";
import { DeleteDiscountButton } from "@/features/admin/discounts/DeleteDiscountButton";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | کدهای تخفیف" };

async function createDiscountAction(formData: FormData) {
  "use server";
  const expiresAt = formData.get("expires_at") as string;
  const maxUses = formData.get("max_uses") as string;

  const result = await createDiscount({
    name: formData.get("name") as string,
    value: Number(formData.get("value")),
    type: (formData.get("type") as "percent" | "fixed") ?? "percent",
    max_uses: maxUses ? Number(maxUses) : null,
    expires_at: expiresAt || null,
  });
  if (!result.success) throw new Error(result.message);
  redirect("/admin/discounts");
}

export default async function DiscountsPage() {
  const discounts = await getAllDiscounts();

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "فروش" }, { label: "تخفیف‌ها" }]}
        title="کدهای تخفیف"
        description="ایجاد و مدیریت کدهای تخفیف فروش دوره‌ها"
      />

      <AdminCard className="flex max-w-lg flex-col gap-4">
        <h2 className="font-bold text-lg">ایجاد کد جدید</h2>
        <form action={createDiscountAction} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium">کد تخفیف</label>
            <input
              name="name"
              required
              placeholder="مثال: FARTAK20"
              className="border rounded-lg px-3 py-2 bg-background text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium">مقدار</label>
              <input
                name="value"
                type="number"
                min={1}
                max={100}
                required
                className="border rounded-lg px-3 py-2 bg-background text-sm"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium">نوع</label>
              <select name="type" className="border rounded-lg px-3 py-2 bg-background text-sm">
                <option value="percent">درصد (%)</option>
                <option value="fixed">مبلغ ثابت (تومان)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium">حداکثر استفاده</label>
              <input
                name="max_uses"
                type="number"
                min={1}
                placeholder="نامحدود"
                className="border rounded-lg px-3 py-2 bg-background text-sm"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium">تاریخ انقضا</label>
              <input
                name="expires_at"
                type="date"
                className="border rounded-lg px-3 py-2 bg-background text-sm"
              />
            </div>
          </div>

          <Button type="submit" className="mt-1">ذخیره کد</Button>
        </form>
      </AdminCard>

      <AdminTableContainer>
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="p-3 text-right">کد</th>
              <th className="p-3 text-right">مقدار</th>
              <th className="p-3 text-right">نوع</th>
              <th className="p-3 text-right">استفاده شده</th>
              <th className="p-3 text-right">حداکثر</th>
              <th className="p-3 text-right">انقضا</th>
              <th className="p-3 text-right">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {discounts.map((d) => (
              <tr key={d.id ?? d.name} className="border-t hover:bg-muted/30 transition-colors">
                <td className="p-3 font-mono font-bold">{d.name}</td>
                <td className="p-3">
                  {d.value}{d.type === "percent" ? "%" : " تومان"}
                </td>
                <td className="p-3 text-muted-foreground">
                  {d.type === "percent" ? "درصد" : "ثابت"}
                </td>
                <td className="p-3">{d.uses_count ?? 0}</td>
                <td className="p-3">{d.max_uses ?? <span className="text-muted-foreground">نامحدود</span>}</td>
                <td className="p-3">
                  {d.expires_at
                    ? new Date(d.expires_at).toLocaleDateString("fa-IR")
                    : <span className="text-muted-foreground">—</span>}
                </td>
                <td className="p-3">
                  {d.id && (
                    <DeleteDiscountButton
                      discountId={d.id}
                      discountName={d.name}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {discounts.length === 0 && (
          <AdminEmptyState title="هنوز کد تخفیفی ایجاد نشده است" />
        )}
      </AdminTableContainer>
    </AdminPage>
  );
}
