import { getAdminStats } from "@/data-layer/admin/getAdminStats";
import { Users, BookOpen, GraduationCap, Banknote, ShoppingCart } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";
import {
  AdminCard,
  AdminPage,
  AdminPageHeader,
} from "@/features/admin/ui/AdminPage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | پنل ادمین" };

const statCards = [
  { key: "total_users",       label: "کاربران",         icon: Users,          color: "text-blue-500" },
  { key: "total_courses",     label: "دوره‌ها",          icon: BookOpen,       color: "text-green-500" },
  { key: "total_enrollments", label: "ثبت‌نام‌ها",        icon: GraduationCap,  color: "text-purple-500" },
  { key: "total_revenue",     label: "درآمد (تومان)",   icon: Banknote,       color: "text-yellow-500" },
  { key: "pending_orders",    label: "سفارش در انتظار", icon: ShoppingCart,   color: "text-orange-500" },
] as const;

export default async function AdminDashboard() {
  const stats = await getAdminStats();

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "داشبورد" }]}
        title="خلاصه وضعیت"
        description="نمایی سریع از کاربران، دوره‌ها، ثبت‌نام‌ها و فروش فرتاک"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {statCards.map(({ key, label, icon: Icon, color }) => (
          <AdminCard
            key={key}
            className="flex flex-col gap-3"
          >
            <div className={`${color} flex items-center gap-2 text-sm font-medium`}>
              <Icon className="w-5 h-5" />
              {label}
            </div>
            <div className="text-3xl font-bold">
              {key === "total_revenue"
                ? stats[key].toLocaleString()
                : stats[key]}
            </div>
          </AdminCard>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
        <Link
          href="/admin/users"
          className="border-2 rounded-xl p-4 hover:border-primary transition-colors flex items-center gap-3"
        >
          <Users className="w-6 h-6 text-primary" />
          <div>
            <p className="font-bold">مدیریت کاربران</p>
            <p className="text-muted-foreground">جستجو، نقش، ثبت‌نام دستی</p>
          </div>
        </Link>
        <Link
          href="/admin/courses"
          className="border-2 rounded-xl p-4 hover:border-primary transition-colors flex items-center gap-3"
        >
          <BookOpen className="w-6 h-6 text-primary" />
          <div>
            <p className="font-bold">مدیریت دوره‌ها</p>
            <p className="text-muted-foreground">افزودن، ویرایش، حذف</p>
          </div>
        </Link>
        <Link
          href="/admin/discounts"
          className="border-2 rounded-xl p-4 hover:border-primary transition-colors flex items-center gap-3"
        >
          <GraduationCap className="w-6 h-6 text-primary" />
          <div>
            <p className="font-bold">کدهای تخفیف</p>
            <p className="text-muted-foreground">ایجاد و مدیریت کدها</p>
          </div>
        </Link>
      </div>
    </AdminPage>
  );
}
