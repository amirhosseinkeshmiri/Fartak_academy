export type LmsScheduleDeliveryType =
  | "in_person"
  | "online"
  | "hybrid";

export type LmsScheduleStatus =
  | "draft"
  | "scheduled"
  | "completed"
  | "cancelled"
  | "rescheduled";

export type LmsCourseDeliveryStatus =
  | "not_scheduled"
  | "upcoming"
  | "in_progress"
  | "completed";

export type LmsScheduleDbRow = {
  id: string;
  course_id: string;
  chapter_id: string | null;
  teacher_id: string | null;
  title: string;
  description: string | null;
  starts_at: Date | string;
  ends_at: Date | string;
  delivery_type: LmsScheduleDeliveryType;
  location: string | null;
  meeting_url?: string | null;
  status: LmsScheduleStatus;
  sort_order: number;
  rescheduled_from: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
  chapter_title?: string | null;
  teacher_name?: string | null;
};

export type AdminLmsScheduleItem = {
  id: string;
  courseId: string;
  chapterId: string | null;
  chapterTitle: string | null;
  teacherId: string | null;
  teacherName: string | null;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string;
  deliveryType: LmsScheduleDeliveryType;
  location: string | null;
  meetingUrl: string | null;
  status: LmsScheduleStatus;
  sortOrder: number;
  rescheduledFrom: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StudentLmsScheduleItem = {
  id: string;
  chapterId: string | null;
  chapterTitle: string | null;
  teacherName: string | null;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string;
  deliveryType: LmsScheduleDeliveryType;
  location: string | null;
  status: Exclude<LmsScheduleStatus, "draft">;
  sortOrder: number;
  rescheduledFrom: string | null;
};

export type CreateLmsScheduleItemInput = {
  courseId: string;
  chapterId?: string | null;
  teacherId?: string | null;
  title: string;
  description?: string | null;
  startsAtLocal: string;
  endsAtLocal: string;
  deliveryType: LmsScheduleDeliveryType;
  location?: string | null;
  meetingUrl?: string | null;
  status: LmsScheduleStatus;
  sortOrder: number;
};

export type UpdateLmsScheduleItemInput = CreateLmsScheduleItemInput & {
  scheduleItemId: string;
};

export type RescheduleLmsScheduleItemInput = {
  courseId: string;
  scheduleItemId: string;
  startsAtLocal: string;
  endsAtLocal: string;
};
