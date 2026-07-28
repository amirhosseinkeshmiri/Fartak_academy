export const navbarItems = [
  { name: "داشبورد",        href: "/dashboard",         icon: "layout-grid"    },
  { name: "دوره‌ها", href: "/dashboard/courses", icon: "book-open" },
  { name: "دوره‌های خریداری‌شده", href: "/dashboard/mycourses", icon: "book-open" },
  { name: "دوره‌های آموزشی من", href: "/dashboard/lms", icon: "graduation-cap" },
  { name: "تکالیف", href: "/dashboard/assignments", icon: "clipboard-list" },
  { name: "گفت‌وگوها",      href: "/dashboard/messages", icon: "message-circle"  },
  { name: "پروفایل",        href: "/dashboard/profile",  icon: "user"           },
  { name: "بازگشت به سایت", href: "/",                   icon: "door-open"      },
] as const;
