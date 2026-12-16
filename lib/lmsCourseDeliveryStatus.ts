import type {
  LmsCourseDeliveryStatus,
  LmsScheduleStatus,
} from "@/features/lms/schedule/types";

export type DeliveryStatusScheduleItem = {
  startsAt: string;
  status: LmsScheduleStatus;
};

export function deriveLmsCourseDeliveryStatus(
  items: readonly DeliveryStatusScheduleItem[],
  nowIso = new Date().toISOString(),
): LmsCourseDeliveryStatus {
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error("INVALID_STATUS_CLOCK");

  const deliveryItems = items.filter((item) =>
    ["scheduled", "rescheduled", "completed"].includes(item.status),
  );
  if (deliveryItems.length === 0) return "not_scheduled";

  const active = deliveryItems.filter(
    (item) => item.status === "scheduled" || item.status === "rescheduled",
  );
  const hasFuture = active.some((item) => Date.parse(item.startsAt) > now);
  const hasStartedActive = active.some(
    (item) => Date.parse(item.startsAt) <= now,
  );
  const hasCompleted = deliveryItems.some(
    (item) => item.status === "completed",
  );

  if (hasFuture && !hasStartedActive && !hasCompleted) return "upcoming";
  if (hasStartedActive || (hasFuture && hasCompleted)) return "in_progress";
  if (!hasFuture && hasCompleted) return "completed";
  return "not_scheduled";
}
