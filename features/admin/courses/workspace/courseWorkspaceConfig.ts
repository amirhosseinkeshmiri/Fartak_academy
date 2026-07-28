export const COURSE_WORKSPACE_SECTIONS = [
  { key: "overview", label: "نمای کلی", segment: "" },
  { key: "sales", label: "صفحه و فروش", segment: "sales" },
  { key: "content", label: "محتوای آموزشی", segment: "content" },
  { key: "schedule", label: "برنامه برگزاری", segment: "schedule" },
  { key: "students", label: "دانشجویان", segment: "students" },
  { key: "team", label: "تیم آموزشی", segment: "team" },
  { key: "assignments", label: "تکالیف و ارزیابی", segment: "assignments" },
  { key: "communication", label: "ارتباطات", segment: "communication" },
  { key: "settings", label: "تنظیمات", segment: "settings" },
] as const;

export function courseWorkspaceHref(
  commerceCourseId: string,
  segment = "",
): string {
  const base = `/admin/courses/${commerceCourseId}`;
  return segment ? `${base}/${segment}` : base;
}

export function isCourseWorkspaceSectionActive(
  pathname: string,
  commerceCourseId: string,
  segment: string,
): boolean {
  const href = courseWorkspaceHref(commerceCourseId, segment);
  if (
    segment === "sales" &&
    pathname === `${courseWorkspaceHref(commerceCourseId)}/edit`
  ) {
    return true;
  }
  return pathname === href;
}

export type CourseAdminDestination =
  | { kind: "workspace"; href: string }
  | { kind: "standalone-education"; href: string }
  | { kind: "missing" };

export function resolveCourseAdminDestination(input: {
  commerceCourseId?: string | null;
  educationalCourseId?: string | null;
}): CourseAdminDestination {
  if (input.commerceCourseId) {
    return {
      kind: "workspace",
      href: courseWorkspaceHref(input.commerceCourseId),
    };
  }
  if (input.educationalCourseId) {
    return {
      kind: "standalone-education",
      href: `/admin/lms/courses/${input.educationalCourseId}/edit`,
    };
  }
  return { kind: "missing" };
}
