export const COURSE_COMMERCIAL_STATUSES = [
  "in_progress",
  "offline_purchase",
] as const;

export type CourseCommercialStatus =
  (typeof COURSE_COMMERCIAL_STATUSES)[number];

export const DEFAULT_COURSE_COMMERCIAL_STATUS: CourseCommercialStatus =
  "in_progress";

export const COURSE_COMMERCIAL_STATUS_LABELS: Record<
  CourseCommercialStatus,
  string
> = {
  in_progress: "در حال برگزاری",
  offline_purchase: "خرید دوره آفلاین",
};

export function isCourseCommercialStatus(
  value: unknown,
): value is CourseCommercialStatus {
  return (
    typeof value === "string" &&
    COURSE_COMMERCIAL_STATUSES.some((status) => status === value)
  );
}
