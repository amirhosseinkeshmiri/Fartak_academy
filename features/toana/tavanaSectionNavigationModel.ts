export const tavanaSectionLinks = [
  ["معرفی دوره", "#why-tavana"],
  ["مسیر آموزشی", "#learning-path"],
  ["سرفصل‌ها", "#syllabus"],
  ["سؤالات متداول", "#faq"],
  ["ثبت‌نام", "#registration"],
  ["ارتباط با ما", "#contact"],
] as const;

export function isTavanaSectionNavigationPath(pathname: string): boolean {
  const normalizedPathname =
    pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return normalizedPathname === "/toana";
}
