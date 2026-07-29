"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  isTavanaSectionNavigationPath,
  tavanaSectionLinks,
} from "./tavanaSectionNavigationModel";

export function TavanaSectionNavigation() {
  const pathname = usePathname();
  if (!isTavanaSectionNavigationPath(pathname)) return null;

  return (
    <nav
      aria-label="دسترسی سریع به بخش‌های دوره"
      className="overflow-x-auto border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
    >
      <ul className="mx-auto flex w-max min-w-full items-center gap-5 px-5 py-4 text-sm font-semibold sm:gap-8 sm:px-8 lg:container lg:justify-center lg:px-12">
        {tavanaSectionLinks.map(([label, href]) => (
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
