import {
  BookOpen,
  GraduationCap,
  LayoutDashboard,
  MessageCircle,
  Newspaper,
  ShoppingBag,
  Users,
  type LucideIcon,
} from "lucide-react";

export type AdminNavigationChild = {
  label: string;
  href: string;
  exact?: boolean;
};

export type AdminNavigationGroup = {
  label: string;
  icon: LucideIcon;
  href?: string;
  children?: readonly AdminNavigationChild[];
};

export const adminNavigation: readonly AdminNavigationGroup[] = [
  {
    label: "داشبورد",
    icon: LayoutDashboard,
    href: "/admin",
  },
  {
    label: "دوره‌ها",
    icon: BookOpen,
    children: [
      { label: "دوره‌ها", href: "/admin/courses" },
      { label: "توانا", href: "/admin/lms/courses" },
    ],
  },
  {
    label: "کاربران",
    icon: Users,
    children: [{ label: "همه کاربران", href: "/admin/users" }],
  },
  {
    label: "ثبت‌نام‌ها",
    icon: GraduationCap,
    children: [
      { label: "خریدها", href: "/admin/enrollments" },
      { label: "دسترسی آموزشی", href: "/admin/lms/enrollments" },
      { label: "صدور دستی گواهینامه", href: "/admin/certificates/manual" },
    ],
  },
  {
    label: "ارتباطات",
    icon: MessageCircle,
    children: [
      {
        label: "تخصیص منتور",
        href: "/admin/lms/assignments/mentor",
      },
    ],
  },
  {
    label: "فروش",
    icon: ShoppingBag,
    children: [
      { label: "سفارش‌ها", href: "/admin/orders" },
      { label: "تخفیف‌ها", href: "/admin/discounts" },
    ],
  },
  {
    label: "وبلاگ",
    icon: Newspaper,
    children: [
      { label: "نوشته‌ها", href: "/admin/blog", exact: true },
      { label: "ایجاد نوشته", href: "/admin/blog/new", exact: true },
      { label: "دیدگاه‌ها", href: "/admin/blog/reviews" },
    ],
  },
] as const;

export function isAdminRouteActive(
  pathname: string,
  href: string,
  exact = false,
): boolean {
  if (href === "/admin" || exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function isAdminGroupActive(
  pathname: string,
  group: AdminNavigationGroup,
): boolean {
  if (group.href && isAdminRouteActive(pathname, group.href)) return true;
  return Boolean(
    group.children?.some((child) =>
      isAdminRouteActive(pathname, child.href, child.exact),
    ),
  );
}
