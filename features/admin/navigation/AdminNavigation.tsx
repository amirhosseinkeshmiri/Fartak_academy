"use client";

import Link from "next/link";
import { ChevronDown, Home } from "lucide-react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  adminNavigation,
  isAdminGroupActive,
  isAdminRouteActive,
} from "./adminNavigationConfig";

type Props = {
  onNavigate?: () => void;
};

export function AdminNavigation({ onNavigate }: Props) {
  const pathname = usePathname();

  return (
    <nav aria-label="ناوبری مدیریت" className="flex flex-col gap-1">
      {adminNavigation.map((group) => {
        const Icon = group.icon;
        const groupActive = isAdminGroupActive(pathname, group);

        if (group.href) {
          return (
            <Link
              key={group.label}
              href={group.href}
              onClick={onNavigate}
              aria-current={groupActive ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium outline-none transition-colors",
                "hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
                groupActive
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "text-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span>{group.label}</span>
            </Link>
          );
        }

        return (
          <details
            key={group.label}
            open={groupActive}
            className="group rounded-lg"
          >
            <summary
              className={cn(
                "flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-lg px-3 text-sm font-medium outline-none transition-colors",
                "hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden",
                groupActive && "bg-muted text-primary",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span className="flex-1">{group.label}</span>
              <ChevronDown
                className="size-4 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="mr-5 mt-1 flex flex-col gap-1 border-r pr-3">
              {group.children?.map((child) => {
                const active = isAdminRouteActive(
                  pathname,
                  child.href,
                  child.exact,
                );
                return (
                  <Link
                    key={`${child.label}-${child.href}`}
                    href={child.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "rounded-md px-3 py-2 text-sm outline-none transition-colors",
                      "hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "bg-primary/10 font-semibold text-primary"
                        : "text-muted-foreground",
                    )}
                  >
                    {child.label}
                  </Link>
                );
              })}
            </div>
          </details>
        );
      })}

      <Link
        href="/"
        onClick={onNavigate}
        className="mt-3 flex min-h-11 items-center gap-3 rounded-lg border px-3 text-sm font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Home className="size-4" aria-hidden="true" />
        بازگشت به سایت
      </Link>
    </nav>
  );
}
