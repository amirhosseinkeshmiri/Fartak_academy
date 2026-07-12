"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { LayoutDashboard, MessageCircle, Users, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";

const items = [
  { name: "داشبورد منتور",  href: "/lms/mentor",          icon: LayoutDashboard },
  { name: "دانشجویانم",    href: "/lms/mentor/students",  icon: Users },
  { name: "جلسات",          href: "/lms/mentor/sessions",  icon: CalendarDays },
  { name: "پیام‌ها",        href: "/lms/mentor/chat",      icon: MessageCircle },
] as const;

export function MentorSidebar() {
  const pathname = usePathname();
  return (
    <div className="border-l-2 dark:bg-slate-950 w-52 h-full hidden md:flex flex-col fixed right-0 top-0 pt-20 px-5 gap-2 overflow-y-auto pb-10">
      <p className="text-xs text-muted-foreground mb-2 font-bold">منتور</p>
      {items.map((item) => {
        const Icon   = item.icon;
        const active = pathname === item.href || (item.href !== "/lms/mentor" && pathname.startsWith(item.href));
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
