"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  ["معرفی دوره", "#why-tavana"],
  ["مسیر آموزشی", "#learning-path"],
  ["سرفصل‌ها", "#syllabus"],
  ["سؤالات متداول", "#faq"],
  ["ثبت‌نام", "#registration"],
  ["ارتباط با ما", "#contact"],
] as const;

export function TavanaSectionNavigation() {
  const pathname = usePathname();
  if (pathname !== "/toana") return null;

  return (
    <nav
      aria-label="دسترسی سریع به بخش‌های دوره"
      className="hidden border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950 lg:block"
    >
      <ul className="container mx-auto flex items-center justify-center gap-8 px-12 py-4 text-sm font-semibold">
        {links.map(([label, href]) => (
          <li key={href}>
            <Link
              href={href}
              className="rounded-md text-slate-600 transition-colors hover:text-[#017FF0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#017FF0] focus-visible:ring-offset-4 dark:text-slate-300"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
