export const navbarItems = [
  { name: "داشبورد",        href: "/dashboard",         icon: "layout-grid"    },
  { name: "دوره های موجود", href: "/dashboard/courses",  icon: "book-open"      },
  { name: "دوره های من",    href: "/dashboard/mycourses", icon: "book-open"     },
  { name: "دوره‌های LMS",   href: "/dashboard/lms",      icon: "graduation-cap" },
  { name: "گفت‌وگوها",      href: "/dashboard/messages", icon: "message-circle"  },
  { name: "پروفایل",        href: "/dashboard/profile",  icon: "user"           },
  { name: "بازگشت به سایت", href: "/",                   icon: "door-open"      },
] as const;
