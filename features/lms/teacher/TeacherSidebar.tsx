"use client";

import Link from "next/link";
import { LayoutDashboard, BookOpen, ClipboardList, BarChart2, Home, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePathname } from "next/navigation";

const teacherNavItems = [
  { name: "داشبورد",          href: "/lms/teacher",              icon: LayoutDashboard },
  { name: "فصل‌های من",      href: "/lms/teacher/chapters",     icon: BookOpen },
  { name: "تکالیف در انتظار", href: "/lms/teacher/submissions",  icon: ClipboardList },
  { name: "کارنامه",          href: "/lms/teacher/gradebook",    icon: BarChart2 },
  { name: "پیام‌های منتورها", href: "/lms/teacher/chat",         icon: MessageCircle },
  { name: "بازگشت به سایت",  href: "/",                         icon: Home },
] as const;

export function TeacherSidebar() {
  const pathname = usePathname();
  return (
    <div className="border-l-2 dark:bg-slate-950 w-52 h-full hidden md:flex flex-col fixed right-0 top-0 pt-20 px-5 gap-2 overflow-y-auto pb-10">
      <p className="text-xs text-muted-foreground mb-2 font-bold">پنل استاد</p>
      {teacherNavItems.map((item) => {
        const Icon   = item.icon;
        const active = pathname === item.href || (item.href !== "/lms/teacher" && pathname.startsWith(item.href));
        return (
          <Link key={item.href} href={item.href}>
            <Button
              className="w-full h-11 flex justify-start gap-2"
              variant={active ? "default" : "outline"}
            >
              <Icon className="w-4 h-4" />
              <span>{item.name}</span>
            </Button>
          </Link>
        );
      })}
    </div>
  );
}
