import Link from "next/link";
import { CalendarClock, MapPin } from "lucide-react";
import type {
  LmsCourseDeliveryStatus,
  StudentLmsScheduleItem,
} from "@/features/lms/schedule/types";
import { formatScheduleDateTime } from "@/lib/lmsScheduleDisplay";
import { LearnerPanel } from "./LearnerWorkspaceUI";

const DELIVERY_LABELS = {
  in_person: "حضوری",
  online: "آنلاین",
  hybrid: "ترکیبی",
} as const;

const DELIVERY_STATUS_LABELS: Record<LmsCourseDeliveryStatus, string> = {
  not_scheduled: "برنامه اعلام نشده",
  upcoming: "در انتظار شروع",
  in_progress: "در حال برگزاری",
  completed: "پایان‌یافته",
};

const SESSION_STATUS_LABELS: Record<StudentLmsScheduleItem["status"], string> =
  {
    scheduled: "برنامه‌ریزی‌شده",
    completed: "برگزارشده",
    cancelled: "لغوشده",
    rescheduled: "زمان تغییر کرده",
  };

function SessionStatus({
  status,
}: {
  status: StudentLmsScheduleItem["status"];
}) {
  const style =
    status === "completed"
      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
      : status === "cancelled"
        ? "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
        : status === "rescheduled"
          ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
          : "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300";
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${style}`}
    >
      {SESSION_STATUS_LABELS[status]}
    </span>
  );
}

function ChapterName({
  item,
  courseSlug,
}: {
  item: StudentLmsScheduleItem;
  courseSlug: string;
}) {
  if (!item.chapterId || !item.chapterTitle) {
    return <span>جلسه عمومی دوره</span>;
  }
  return (
    <Link
      href={`/dashboard/lms/${courseSlug}/${item.chapterId}`}
      className="font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {item.chapterTitle}
    </Link>
  );
}

function PreviousTime({ item }: { item: StudentLmsScheduleItem }) {
  if (item.status !== "rescheduled" || !item.rescheduledFrom) return null;
  return (
    <p className="mt-1 text-xs text-amber-700 line-through dark:text-amber-300">
      زمان قبلی: {formatScheduleDateTime(item.rescheduledFrom)}
    </p>
  );
}

function SessionLocation({ item }: { item: StudentLmsScheduleItem }) {
  if (
    (item.deliveryType !== "in_person" && item.deliveryType !== "hybrid") ||
    !item.location
  ) {
    return null;
  }
  return (
    <span className="inline-flex items-start gap-1">
      <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      {item.location}
    </span>
  );
}

function NextSessionCard({
  item,
  courseSlug,
}: {
  item: StudentLmsScheduleItem;
  courseSlug: string;
}) {
  return (
    <section
      aria-labelledby="next-session-title"
      className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 dark:border-blue-900 dark:bg-blue-950/30 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
            جلسه بعدی
          </p>
          <h3 id="next-session-title" className="mt-1 font-bold">
            {item.title}
          </h3>
        </div>
        {item.status === "rescheduled" && (
          <SessionStatus status="rescheduled" />
        )}
      </div>
      <p className="mt-4 font-medium">
        {formatScheduleDateTime(item.startsAt, item.endsAt)}
      </p>
      <PreviousTime item={item} />
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="text-xs text-muted-foreground">نوع برگزاری</dt>
          <dd className="mt-1">{DELIVERY_LABELS[item.deliveryType]}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">فصل مرتبط</dt>
          <dd className="mt-1">
            <ChapterName item={item} courseSlug={courseSlug} />
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">مدرس</dt>
          <dd className="mt-1">{item.teacherName ?? "مدرس مشخص نشده"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">محل برگزاری</dt>
          <dd className="mt-1">
            <SessionLocation item={item} />
            {!item.location &&
              (item.deliveryType === "in_person" ||
                item.deliveryType === "hybrid") &&
              "هنوز اعلام نشده"}
            {item.deliveryType === "online" && "آنلاین"}
          </dd>
        </div>
      </dl>
      {item.deliveryType === "online" && (
        <p className="mt-4 rounded-xl bg-background/80 p-3 text-xs leading-6 text-muted-foreground">
          لینک ورود نزدیک زمان جلسه در دسترس قرار می‌گیرد.
        </p>
      )}
    </section>
  );
}

function Timetable({
  items,
  courseSlug,
}: {
  items: StudentLmsScheduleItem[];
  courseSlug: string;
}) {
  return (
    <>
      <div className="hidden md:block">
        <table className="w-full text-sm">
          <caption className="sr-only">برنامه برگزاری دوره</caption>
          <thead className="border-b bg-muted/40 text-start text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-3 text-start">
                تاریخ و ساعت
              </th>
              <th scope="col" className="px-3 py-3 text-start">
                عنوان
              </th>
              <th scope="col" className="px-3 py-3 text-start">
                فصل مرتبط
              </th>
              <th scope="col" className="px-3 py-3 text-start">
                مدرس
              </th>
              <th scope="col" className="px-3 py-3 text-start">
                نوع برگزاری
              </th>
              <th scope="col" className="px-3 py-3 text-start">
                وضعیت
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-b last:border-b-0">
                <td className="min-w-48 px-3 py-4 align-top">
                  {formatScheduleDateTime(item.startsAt, item.endsAt)}
                  <PreviousTime item={item} />
                </td>
                <td className="px-3 py-4 align-top font-medium">
                  {item.title}
                  <div className="mt-1 text-xs font-normal text-muted-foreground">
                    <SessionLocation item={item} />
                  </div>
                </td>
                <td className="px-3 py-4 align-top">
                  <ChapterName item={item} courseSlug={courseSlug} />
                </td>
                <td className="px-3 py-4 align-top">
                  {item.teacherName ?? "مدرس مشخص نشده"}
                </td>
                <td className="px-3 py-4 align-top">
                  {DELIVERY_LABELS[item.deliveryType]}
                </td>
                <td className="px-3 py-4 align-top">
                  <SessionStatus status={item.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ol className="grid gap-3 md:hidden">
        {items.map((item) => (
          <li key={item.id} className="rounded-xl border p-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-semibold">{item.title}</h3>
              <SessionStatus status={item.status} />
            </div>
            <p className="mt-3 text-sm font-medium">
              {formatScheduleDateTime(item.startsAt, item.endsAt)}
            </p>
            <PreviousTime item={item} />
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">نوع برگزاری</dt>
                <dd className="mt-1">{DELIVERY_LABELS[item.deliveryType]}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">فصل مرتبط</dt>
                <dd className="mt-1">
                  <ChapterName item={item} courseSlug={courseSlug} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">مدرس</dt>
                <dd className="mt-1">{item.teacherName ?? "مدرس مشخص نشده"}</dd>
              </div>
              {(item.deliveryType === "in_person" ||
                item.deliveryType === "hybrid") && (
                <div>
                  <dt className="text-xs text-muted-foreground">محل برگزاری</dt>
                  <dd className="mt-1">
                    <SessionLocation item={item} />
                    {!item.location && "هنوز اعلام نشده"}
                  </dd>
                </div>
              )}
            </dl>
          </li>
        ))}
      </ol>
    </>
  );
}

export function StudentCourseSchedule({
  items,
  nextSession,
  deliveryStatus,
  courseSlug,
}: {
  items: StudentLmsScheduleItem[];
  nextSession: StudentLmsScheduleItem | null;
  deliveryStatus: LmsCourseDeliveryStatus;
  courseSlug: string;
}) {
  const nextSessionEmpty =
    items.length === 0
      ? "برنامه برگزاری این دوره هنوز اعلام نشده است."
      : deliveryStatus === "completed"
        ? "جلسه‌های برنامه‌ریزی‌شده این دوره به پایان رسیده‌اند."
        : "جلسه آینده‌ای برای این دوره ثبت نشده است.";

  return (
    <LearnerPanel
      title="برنامه برگزاری دوره"
      description={`وضعیت برگزاری: ${DELIVERY_STATUS_LABELS[deliveryStatus]}`}
      icon={CalendarClock}
    >
      <div className="space-y-5">
        {nextSession ? (
          <NextSessionCard item={nextSession} courseSlug={courseSlug} />
        ) : (
          <p className="rounded-xl bg-muted/50 p-4 text-sm leading-7 text-muted-foreground">
            {nextSessionEmpty}
          </p>
        )}
        {items.length > 0 && (
          <Timetable items={items} courseSlug={courseSlug} />
        )}
      </div>
    </LearnerPanel>
  );
}
