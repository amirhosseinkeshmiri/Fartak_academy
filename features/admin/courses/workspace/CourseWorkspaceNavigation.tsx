"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  COURSE_WORKSPACE_SECTIONS,
  courseWorkspaceHref,
  isCourseWorkspaceSectionActive,
} from "./courseWorkspaceConfig";

export function CourseWorkspaceNavigation({
  commerceCourseId,
}: {
  commerceCourseId: string;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label="بخش‌های فضای مدیریت دوره" className="max-w-full">
      <div className="flex max-w-full gap-1 overflow-x-auto rounded-lg border bg-background p-1 [scrollbar-width:thin]">
        {COURSE_WORKSPACE_SECTIONS.map((section) => {
          const active = isCourseWorkspaceSectionActive(
            pathname,
            commerceCourseId,
            section.segment,
          );
          return (
            <Link
              key={section.key}
              href={courseWorkspaceHref(commerceCourseId, section.segment)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "min-h-10 shrink-0 rounded-md px-3 py-2 text-sm font-medium outline-none transition-colors",
                "hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90"
                  : "text-muted-foreground",
              )}
            >
              {section.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
