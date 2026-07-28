import "server-only";

import {
  tehranLocalDateTimeToIso,
} from "@/lib/lmsScheduleTime";
import { isSafeLmsMeetingUrl } from "@/lib/lmsScheduleMeetingUrl";
import type {
  CreateLmsScheduleItemInput,
  LmsScheduleDeliveryType,
  LmsScheduleStatus,
} from "@/features/lms/schedule/types";

const DELIVERY_TYPES = new Set<LmsScheduleDeliveryType>([
  "in_person",
  "online",
  "hybrid",
]);
const STATUSES = new Set<LmsScheduleStatus>([
  "draft",
  "scheduled",
  "completed",
  "cancelled",
  "rescheduled",
]);

export type ValidatedLmsScheduleInput = {
  courseId: string;
  chapterId: string | null;
  teacherId: string | null;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string;
  deliveryType: LmsScheduleDeliveryType;
  location: string | null;
  meetingUrl: string | null;
  status: LmsScheduleStatus;
  sortOrder: number;
};

export type LmsScheduleValidationResult =
  | { success: true; data: ValidatedLmsScheduleInput }
  | {
      success: false;
      fieldErrors: Record<string, string[]>;
      message: string;
    };

export function validateLmsScheduleInput(
  input: CreateLmsScheduleItemInput,
): LmsScheduleValidationResult {
  const fieldErrors: Record<string, string[]> = {};
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const description =
    typeof input.description === "string" && input.description.trim()
      ? input.description.trim()
      : null;
  const location =
    typeof input.location === "string" && input.location.trim()
      ? input.location.trim()
      : null;
  const meetingUrl =
    typeof input.meetingUrl === "string" && input.meetingUrl.trim()
      ? input.meetingUrl.trim()
      : null;

  if (!title) fieldErrors.title = ["عنوان جلسه الزامی است."];
  else if (title.length > 255) {
    fieldErrors.title = ["عنوان جلسه نباید بیشتر از ۲۵۵ نویسه باشد."];
  }
  if (location && location.length > 500) {
    fieldErrors.location = ["محل برگزاری نباید بیشتر از ۵۰۰ نویسه باشد."];
  }
  if (!DELIVERY_TYPES.has(input.deliveryType)) {
    fieldErrors.deliveryType = ["نوع برگزاری معتبر نیست."];
  }
  if (!STATUSES.has(input.status)) {
    fieldErrors.status = ["وضعیت جلسه معتبر نیست."];
  }
  if (!Number.isSafeInteger(input.sortOrder) || input.sortOrder < 0) {
    fieldErrors.sortOrder = ["ترتیب نمایش باید یک عدد صحیح نامنفی باشد."];
  }

  const startsAt = tehranLocalDateTimeToIso(input.startsAtLocal);
  const endsAt = tehranLocalDateTimeToIso(input.endsAtLocal);
  if (!startsAt) {
    fieldErrors.startsAtLocal = ["زمان شروع معتبر نیست."];
  }
  if (!endsAt) {
    fieldErrors.endsAtLocal = ["زمان پایان معتبر نیست."];
  }
  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
    fieldErrors.endsAtLocal = ["زمان پایان باید بعد از زمان شروع باشد."];
  }

  if (input.deliveryType === "in_person") {
    if (!location) fieldErrors.location = ["محل برگزاری حضوری الزامی است."];
    if (meetingUrl) {
      fieldErrors.meetingUrl = [
        "برای جلسه حضوری نباید پیوند جلسه آنلاین ثبت شود.",
      ];
    }
  }
  if (input.deliveryType === "online") {
    if (!meetingUrl || !isSafeLmsMeetingUrl(meetingUrl)) {
      fieldErrors.meetingUrl = ["پیوند HTTPS معتبر برای جلسه آنلاین الزامی است."];
    }
  }
  if (input.deliveryType === "hybrid") {
    if (!location) fieldErrors.location = ["محل برگزاری ترکیبی الزامی است."];
    if (!meetingUrl || !isSafeLmsMeetingUrl(meetingUrl)) {
      fieldErrors.meetingUrl = [
        "پیوند HTTPS معتبر برای جلسه ترکیبی الزامی است.",
      ];
    }
  }

  if (Object.keys(fieldErrors).length > 0 || !startsAt || !endsAt) {
    return {
      success: false,
      message: "اطلاعات برنامه برگزاری معتبر نیست.",
      fieldErrors,
    };
  }

  return {
    success: true,
    data: {
      courseId: input.courseId,
      chapterId: input.chapterId || null,
      teacherId: input.teacherId || null,
      title,
      description,
      startsAt,
      endsAt,
      deliveryType: input.deliveryType,
      location,
      meetingUrl,
      status: input.status,
      sortOrder: input.sortOrder,
    },
  };
}
