import Link from "next/link";
import {
  LayoutDashboard, Users, BookOpen, ShoppingBag, Tag,
  Home, ClipboardList, Newspaper, GraduationCap, Layers, UserCheck, UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const adminNavItems = [
  { name: "داشبورد",       href: "/admin",              icon: LayoutDashboard },
  { name: "کاربران",       href: "/admin/users",         icon: Users },
  { name: "دوره‌ها",       href: "/admin/courses",       icon: BookOpen },
  { name: "وبلاگ",         href: "/admin/blog",          icon: Newspaper },
  { name: "سفارشات",       href: "/admin/orders",        icon: ShoppingBag },
  { name: "کدهای تخفیف",  href: "/admin/discounts",     icon: Tag },
  { name: "گزارش ثبت‌نام", href: "/admin/enrollments",   icon: ClipboardList },
  { name: "بازگشت به سایت", href: "/",                  icon: Home },
] as const;

const lmsNavItems = [
  { name: "دوره‌های LMS",   href: "/admin/lms/courses",             icon: GraduationCap },
  { name: "ثبت‌نام LMS",    href: "/admin/lms/enrollments",         icon: UserPlus },
  { name: "تخصیص استاد",   href: "/admin/lms/assignments/teacher", icon: Layers },
  { name: "تخصیص منتور",   href: "/admin/lms/assignments/mentor",  icon: UserCheck },
] as const;

export default function AdminSidebar() {
  return (
    <div className="border-l-2 dark:bg-slate-950 w-52 h-full hidden md:flex flex-col fixed right-0 top-0 pt-20 px-5 gap-2 overflow-y-auto pb-10">
      <p className="text-xs text-muted-foreground mb-2 font-bold">پنل ادمین</p>
      {adminNavItems.map((item) => {
        const Icon = item.icon;
        return (
          <Link key={item.href} href={item.href}>
            <Button className="w-full h-11 flex justify-start gap-2" variant="outline">
              <Icon className="w-4 h-4" />
              <span>{item.name}</span>
            </Button>
          </Link>
        );
      })}

      <p className="text-xs text-muted-foreground mt-4 mb-1 font-bold">سیستم LMS</p>
      {lmsNavItems.map((item) => {
        const Icon = item.icon;
        return (
          <Link key={item.href} href={item.href}>
            <Button className="w-full h-11 flex justify-start gap-2" variant="outline">
              <Icon className="w-4 h-4" />
              <span>{item.name}</span>
            </Button>
          </Link>
        );
      })}
    </div>
  );
}
