"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AdminAlert,
  AdminCard,
  AdminEmptyState,
  AdminField,
  AdminStatusBadge,
  AdminTableContainer,
} from "@/features/admin/ui/AdminPage";
import type {
  AdminLmsScheduleItem,
  CreateLmsScheduleItemInput,
  LmsScheduleDeliveryType,
} from "@/features/lms/schedule/types";
import {
  formatScheduleDateTime,
  scheduleIsoToTehranLocalInput,
} from "@/lib/lmsScheduleDisplay";
import { isSafeLmsMeetingUrl } from "@/lib/lmsScheduleMeetingUrl";
import { getAdminStatusPresentation } from "@/lib/adminStatus";
import {
  mutationMessage,
  safelyParseMutationResponse,
} from "@/lib/clientMutation";

type ChapterOption = {
  id: string;
  title: string;
  teacherId: string | null;
  teacherName: string | null;
};

type FormState = Omit<CreateLmsScheduleItemInput, "courseId">;

const EMPTY_FORM: FormState = {
  chapterId: null,
  teacherId: null,
  title: "",
  description: "",
  startsAtLocal: "",
  endsAtLocal: "",
  deliveryType: "in_person",
  location: "",
  meetingUrl: "",
  status: "draft",
  sortOrder: 0,
};

const DELIVERY_LABELS: Record<LmsScheduleDeliveryType, string> = {
  in_person: "حضوری",
  online: "آنلاین",
  hybrid: "ترکیبی",
};

function formFromItem(item: AdminLmsScheduleItem): FormState {
  return {
    chapterId: item.chapterId,
    teacherId: item.teacherId,
    title: item.title,
    description: item.description ?? "",
    startsAtLocal: scheduleIsoToTehranLocalInput(item.startsAt),
    endsAtLocal: scheduleIsoToTehranLocalInput(item.endsAt),
    deliveryType: item.deliveryType,
    location: item.location ?? "",
    meetingUrl: item.meetingUrl ?? "",
    status: item.status,
    sortOrder: item.sortOrder,
  };
}

export function ScheduleManager({
  commerceCourseId,
  initialItems,
  chapters,
}: {
  commerceCourseId: string;
  initialItems: AdminLmsScheduleItem[];
  chapters: ChapterOption[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [editing, setEditing] = useState<
    AdminLmsScheduleItem | "create" | null
  >(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [rescheduling, setRescheduling] = useState<AdminLmsScheduleItem | null>(
    null,
  );
  const [rescheduleTimes, setRescheduleTimes] = useState({
    startsAtLocal: "",
    endsAtLocal: "",
  });
  const [result, setResult] = useState<{
    tone: "success" | "error";
    message: string;
    fieldErrors?: Record<string, string[]>;
  } | null>(null);

  const teachers = useMemo(() => {
    const unique = new Map<string, string>();
    for (const chapter of chapters) {
      if (chapter.teacherId && chapter.teacherName) {
        unique.set(chapter.teacherId, chapter.teacherName);
      }
    }
    return [...unique].map(([id, name]) => ({ id, name }));
  }, [chapters]);

  const selectedChapter = chapters.find(
    (chapter) => chapter.id === form.chapterId,
  );
  const teacherOptions = selectedChapter
    ? selectedChapter.teacherId && selectedChapter.teacherName
      ? [{ id: selectedChapter.teacherId, name: selectedChapter.teacherName }]
      : []
    : teachers;
  const base = `/api/lms/admin/course-workspaces/${commerceCourseId}/schedule`;

  function openCreate() {
    setEditing("create");
    setForm(EMPTY_FORM);
    setResult(null);
  }

  function openEdit(item: AdminLmsScheduleItem) {
    setEditing(item);
    setForm(formFromItem(item));
    setResult(null);
  }

  function openReschedule(item: AdminLmsScheduleItem) {
    setRescheduling(item);
    setRescheduleTimes({
      startsAtLocal: scheduleIsoToTehranLocalInput(item.startsAt),
      endsAtLocal: scheduleIsoToTehranLocalInput(item.endsAt),
    });
    setResult(null);
  }

  function chooseChapter(chapterId: string) {
    const chapter = chapters.find((item) => item.id === chapterId);
    setForm((current) => ({
      ...current,
      chapterId: chapterId || null,
      teacherId: chapter?.teacherId ?? null,
    }));
  }

  async function jsonMutation(
    url: string,
    method: "POST" | "PATCH" | "DELETE",
    body?: object,
  ) {
    const response = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const payload = await safelyParseMutationResponse(response);
    return { response, payload };
  }

  function finish(response: Response, payload: Record<string, unknown>) {
    setResult({
      tone: response.ok ? "success" : "error",
      message: mutationMessage(
        payload,
        response.ok ? "تغییرات ثبت شد." : "ثبت تغییرات انجام نشد.",
      ),
      fieldErrors:
        payload.fieldErrors && typeof payload.fieldErrors === "object"
          ? (payload.fieldErrors as Record<string, string[]>)
          : undefined,
    });
    if (response.ok) {
      setEditing(null);
      setRescheduling(null);
      router.refresh();
    }
  }

  async function runMutation(
    operation: () => Promise<{
      response: Response;
      payload: Record<string, unknown>;
    }>,
  ) {
    if (pending) return;
    setPending(true);
    setResult(null);
    try {
      const { response, payload } = await operation();
      finish(response, payload);
    } catch {
      setResult({
        tone: "error",
        message: "ارتباط با سرور برقرار نشد. دوباره تلاش کنید.",
      });
    } finally {
      setPending(false);
    }
  }

  function submitForm(event: React.FormEvent) {
    event.preventDefault();
    if (!editing || pending) return;
    void runMutation(async () => {
      const target = editing === "create" ? base : `${base}/${editing.id}`;
      const body =
        editing === "create"
          ? { input: form }
          : { action: "update", input: form };
      return jsonMutation(
        target,
        editing === "create" ? "POST" : "PATCH",
        body,
      );
    });
  }

  function itemAction(
    item: AdminLmsScheduleItem,
    action: "cancel" | "complete" | "delete",
  ) {
    const confirmation =
      action === "cancel"
        ? "این جلسه لغو شود؟ جلسه در سابقه برنامه باقی می‌ماند."
        : action === "complete"
          ? "این جلسه به‌عنوان برگزارشده ثبت شود؟"
          : "این پیش‌نویس برای همیشه حذف شود؟";
    if (pending || !window.confirm(confirmation)) return;
    void runMutation(() =>
      jsonMutation(
        `${base}/${item.id}`,
        action === "delete" ? "DELETE" : "PATCH",
        action === "delete" ? undefined : { action },
      ),
    );
  }

  function submitReschedule(event: React.FormEvent) {
    event.preventDefault();
    if (!rescheduling || pending) return;
    void runMutation(() =>
      jsonMutation(`${base}/${rescheduling.id}`, "PATCH", {
        action: "reschedule",
        ...rescheduleTimes,
      }),
    );
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (pending || target < 0 || target >= initialItems.length) return;
    const ids = initialItems.map((item) => item.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    void runMutation(() =>
      jsonMutation(base, "PATCH", {
        orderedIds: ids,
      }),
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-end">
        <Button onClick={openCreate} disabled={pending}>
          <Plus aria-hidden="true" />
          افزودن جلسه
        </Button>
      </div>

      {result && <AdminAlert tone={result.tone}>{result.message}</AdminAlert>}

      {editing && (
        <AdminCard
          aria-label={editing === "create" ? "ایجاد جلسه" : "ویرایش جلسه"}
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-bold">
              {editing === "create" ? "جلسه جدید" : "ویرایش جلسه"}
            </h2>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label="بستن فرم"
              onClick={() => setEditing(null)}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
          <ScheduleForm
            form={form}
            setForm={setForm}
            chapters={chapters}
            teacherOptions={teacherOptions}
            chooseChapter={chooseChapter}
            fieldErrors={result?.fieldErrors}
            pending={pending}
            editing={editing !== "create"}
            onSubmit={submitForm}
          />
        </AdminCard>
      )}

      {rescheduling && (
        <AdminCard aria-label="تغییر زمان جلسه">
          <h2 className="font-bold">تغییر زمان «{rescheduling.title}»</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            زمان فعلی:{" "}
            {formatScheduleDateTime(rescheduling.startsAt, rescheduling.endsAt)}
          </p>
          <form
            onSubmit={submitReschedule}
            className="mt-4 grid gap-4 sm:grid-cols-2"
          >
            <AdminField label="شروع جدید" htmlFor="reschedule-start" required>
              <input
                id="reschedule-start"
                type="datetime-local"
                required
                value={rescheduleTimes.startsAtLocal}
                onChange={(event) =>
                  setRescheduleTimes((current) => ({
                    ...current,
                    startsAtLocal: event.target.value,
                  }))
                }
                className="rounded-lg border bg-background px-3 py-2"
              />
            </AdminField>
            <AdminField label="پایان جدید" htmlFor="reschedule-end" required>
              <input
                id="reschedule-end"
                type="datetime-local"
                required
                value={rescheduleTimes.endsAtLocal}
                onChange={(event) =>
                  setRescheduleTimes((current) => ({
                    ...current,
                    endsAtLocal: event.target.value,
                  }))
                }
                className="rounded-lg border bg-background px-3 py-2"
              />
            </AdminField>
            <div className="flex gap-2 sm:col-span-2">
              <Button disabled={pending}>ثبت زمان جدید</Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setRescheduling(null)}
              >
                انصراف
              </Button>
            </div>
          </form>
        </AdminCard>
      )}

      {initialItems.length === 0 ? (
        <AdminCard>
          <AdminEmptyState
            title="برنامه برگزاری این دوره هنوز ثبت نشده است."
            description="اولین جلسه را به‌صورت پیش‌نویس یا برنامه‌ریزی‌شده ثبت کنید."
            action={<Button onClick={openCreate}>افزودن جلسه</Button>}
          />
        </AdminCard>
      ) : (
        <>
          <DesktopSchedule
            items={initialItems}
            pending={pending}
            onEdit={openEdit}
            onAction={itemAction}
            onReschedule={openReschedule}
            onMove={move}
          />
          <MobileSchedule
            items={initialItems}
            pending={pending}
            onEdit={openEdit}
            onAction={itemAction}
            onReschedule={openReschedule}
            onMove={move}
          />
        </>
      )}
    </div>
  );
}

function ScheduleForm({
  form,
  setForm,
  chapters,
  teacherOptions,
  chooseChapter,
  fieldErrors,
  pending,
  editing,
  onSubmit,
}: {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  chapters: ChapterOption[];
  teacherOptions: Array<{ id: string; name: string }>;
  chooseChapter: (id: string) => void;
  fieldErrors?: Record<string, string[]>;
  pending: boolean;
  editing: boolean;
  onSubmit: (event: React.FormEvent) => void;
}) {
  const field = (name: keyof FormState) => fieldErrors?.[name]?.[0];
  const inputClass =
    "min-h-10 rounded-lg border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
      <AdminField
        label="عنوان جلسه"
        htmlFor="schedule-title"
        required
        error={field("title")}
      >
        <input
          id="schedule-title"
          required
          maxLength={255}
          value={form.title}
          onChange={(e) => setForm((v) => ({ ...v, title: e.target.value }))}
          className={inputClass}
          aria-invalid={Boolean(field("title"))}
          aria-describedby={field("title") ? "schedule-title-error" : undefined}
        />
      </AdminField>
      <AdminField
        label="وضعیت"
        htmlFor="schedule-status"
        required
        error={field("status")}
      >
        <select
          id="schedule-status"
          value={form.status}
          disabled={
            editing && form.status !== "draft" && form.status !== "scheduled"
          }
          onChange={(e) =>
            setForm((v) => ({
              ...v,
              status: e.target.value as "draft" | "scheduled",
            }))
          }
          className={inputClass}
        >
          {form.status !== "draft" && form.status !== "scheduled" && (
            <option value={form.status}>
              {getAdminStatusPresentation(form.status).label}
            </option>
          )}
          <option value="draft">پیش‌نویس</option>
          <option value="scheduled">برنامه‌ریزی‌شده</option>
        </select>
      </AdminField>
      <AdminField
        label="شروع"
        htmlFor="schedule-start"
        required
        error={field("startsAtLocal")}
      >
        <input
          id="schedule-start"
          type="datetime-local"
          required
          value={form.startsAtLocal}
          onChange={(e) =>
            setForm((v) => ({ ...v, startsAtLocal: e.target.value }))
          }
          className={inputClass}
          aria-describedby={
            field("startsAtLocal") ? "schedule-start-error" : undefined
          }
        />
      </AdminField>
      <AdminField
        label="پایان"
        htmlFor="schedule-end"
        required
        error={field("endsAtLocal")}
      >
        <input
          id="schedule-end"
          type="datetime-local"
          required
          value={form.endsAtLocal}
          onChange={(e) =>
            setForm((v) => ({ ...v, endsAtLocal: e.target.value }))
          }
          className={inputClass}
          aria-describedby={
            field("endsAtLocal") ? "schedule-end-error" : undefined
          }
        />
      </AdminField>
      <AdminField label="فصل مرتبط" htmlFor="schedule-chapter">
        <select
          id="schedule-chapter"
          value={form.chapterId ?? ""}
          onChange={(e) => chooseChapter(e.target.value)}
          className={inputClass}
        >
          <option value="">بدون فصل</option>
          {chapters.map((chapter) => (
            <option key={chapter.id} value={chapter.id}>
              {chapter.title}
            </option>
          ))}
        </select>
      </AdminField>
      <AdminField
        label="مدرس آموزشی"
        htmlFor="schedule-teacher"
        error={field("teacherId")}
      >
        <select
          id="schedule-teacher"
          value={form.teacherId ?? ""}
          onChange={(e) =>
            setForm((v) => ({ ...v, teacherId: e.target.value || null }))
          }
          className={inputClass}
        >
          <option value="">بدون مدرس</option>
          {teacherOptions.map((teacher) => (
            <option key={teacher.id} value={teacher.id}>
              {teacher.name}
            </option>
          ))}
        </select>
      </AdminField>
      <AdminField
        label="نوع برگزاری"
        htmlFor="schedule-delivery"
        required
        error={field("deliveryType")}
      >
        <select
          id="schedule-delivery"
          value={form.deliveryType}
          onChange={(e) =>
            setForm((v) => ({
              ...v,
              deliveryType: e.target.value as LmsScheduleDeliveryType,
              meetingUrl: e.target.value === "in_person" ? "" : v.meetingUrl,
            }))
          }
          className={inputClass}
        >
          <option value="in_person">حضوری</option>
          <option value="online">آنلاین</option>
          <option value="hybrid">ترکیبی</option>
        </select>
      </AdminField>
      <AdminField
        label="ترتیب نمایش"
        htmlFor="schedule-order"
        required
        error={field("sortOrder")}
      >
        <input
          id="schedule-order"
          type="number"
          min={0}
          step={1}
          required
          value={form.sortOrder}
          onChange={(e) =>
            setForm((v) => ({ ...v, sortOrder: Number(e.target.value) }))
          }
          className={inputClass}
        />
      </AdminField>
      {(form.deliveryType === "in_person" ||
        form.deliveryType === "hybrid" ||
        form.deliveryType === "online") && (
        <AdminField
          label="محل برگزاری"
          htmlFor="schedule-location"
          required={form.deliveryType !== "online"}
          error={field("location")}
        >
          <input
            id="schedule-location"
            maxLength={500}
            value={form.location ?? ""}
            required={form.deliveryType !== "online"}
            onChange={(e) =>
              setForm((v) => ({ ...v, location: e.target.value }))
            }
            className={inputClass}
          />
        </AdminField>
      )}
      {form.deliveryType !== "in_person" && (
        <AdminField
          label="پیوند جلسه آنلاین"
          htmlFor="schedule-url"
          required
          error={field("meetingUrl")}
        >
          <input
            id="schedule-url"
            type="url"
            required
            placeholder="https://"
            value={form.meetingUrl ?? ""}
            onChange={(e) =>
              setForm((v) => ({ ...v, meetingUrl: e.target.value }))
            }
            className={inputClass}
            dir="ltr"
          />
        </AdminField>
      )}
      <AdminField
        label="توضیحات"
        htmlFor="schedule-description"
        className="md:col-span-2"
      >
        <textarea
          id="schedule-description"
          rows={3}
          value={form.description ?? ""}
          onChange={(e) =>
            setForm((v) => ({ ...v, description: e.target.value }))
          }
          className={inputClass}
        />
      </AdminField>
      <div className="flex flex-wrap gap-2 md:col-span-2" aria-live="polite">
        <Button disabled={pending}>
          {pending ? "در حال ثبت..." : editing ? "ذخیره تغییرات" : "ایجاد جلسه"}
        </Button>
      </div>
    </form>
  );
}

type Actions = {
  items: AdminLmsScheduleItem[];
  pending: boolean;
  onEdit: (item: AdminLmsScheduleItem) => void;
  onAction: (
    item: AdminLmsScheduleItem,
    action: "cancel" | "complete" | "delete",
  ) => void;
  onReschedule: (item: AdminLmsScheduleItem) => void;
};

function ItemActions({
  item,
  index,
  count,
  pending,
  onEdit,
  onAction,
  onReschedule,
  onMove,
}: {
  item: AdminLmsScheduleItem;
  index: number;
  count: number;
  pending: boolean;
  onEdit: Actions["onEdit"];
  onAction: Actions["onAction"];
  onReschedule: Actions["onReschedule"];
  onMove?: (index: number, direction: -1 | 1) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      <Button
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={() => onEdit(item)}
      >
        ویرایش
      </Button>
      {(item.status === "scheduled" || item.status === "rescheduled") && (
        <>
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => onReschedule(item)}
          >
            تغییر زمان
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => onAction(item, "complete")}
          >
            برگزار شد
          </Button>
          <Button
            size="sm"
            variant="destructive"
            disabled={pending}
            onClick={() => onAction(item, "cancel")}
          >
            لغو
          </Button>
        </>
      )}
      {item.status === "draft" && (
        <Button
          size="sm"
          variant="destructive"
          disabled={pending}
          onClick={() => onAction(item, "delete")}
        >
          حذف پیش‌نویس
        </Button>
      )}
      {onMove && (
        <>
          <Button
            size="sm"
            variant="outline"
            disabled={pending || index === 0}
            onClick={() => onMove(index, -1)}
          >
            بالا
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={pending || index === count - 1}
            onClick={() => onMove(index, 1)}
          >
            پایین
          </Button>
        </>
      )}
    </div>
  );
}

function TimeCell({ item }: { item: AdminLmsScheduleItem }) {
  return (
    <div className="space-y-1">
      <p>{formatScheduleDateTime(item.startsAt, item.endsAt)}</p>
      {item.status === "rescheduled" && item.rescheduledFrom && (
        <p className="text-xs text-amber-700">
          زمان قبلی: {formatScheduleDateTime(item.rescheduledFrom)}
        </p>
      )}
    </div>
  );
}

function DesktopSchedule(
  props: Actions & { onMove: (index: number, direction: -1 | 1) => void },
) {
  return (
    <AdminTableContainer
      label="برنامه برگزاری دوره"
      className="hidden md:block"
    >
      <table>
        <thead>
          <tr>
            <th>تاریخ و ساعت</th>
            <th>عنوان جلسه</th>
            <th>فصل مرتبط</th>
            <th>مدرس</th>
            <th>نوع برگزاری</th>
            <th>وضعیت</th>
            <th>عملیات</th>
          </tr>
        </thead>
        <tbody>
          {props.items.map((item, index) => (
            <tr key={item.id}>
              <td className="min-w-48">
                <TimeCell item={item} />
              </td>
              <td>
                <p className="font-medium">{item.title}</p>
                <MeetingLink item={item} />
              </td>
              <td>{item.chapterTitle ?? "—"}</td>
              <td>{item.teacherName ?? "—"}</td>
              <td>{DELIVERY_LABELS[item.deliveryType]}</td>
              <td>
                <AdminStatusBadge status={item.status} />
              </td>
              <td>
                <ItemActions
                  item={item}
                  index={index}
                  count={props.items.length}
                  {...props}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminTableContainer>
  );
}

function MobileSchedule(
  props: Actions & { onMove: (index: number, direction: -1 | 1) => void },
) {
  return (
    <div className="grid gap-3 md:hidden">
      {props.items.map((item, index) => (
        <AdminCard key={item.id}>
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-bold">{item.title}</h3>
            <AdminStatusBadge status={item.status} />
          </div>
          <div className="mt-3 text-sm">
            <TimeCell item={item} />
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <div>
              <dt className="text-muted-foreground">نوع</dt>
              <dd>{DELIVERY_LABELS[item.deliveryType]}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">فصل</dt>
              <dd>{item.chapterTitle ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">مدرس</dt>
              <dd>{item.teacherName ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">محل</dt>
              <dd>{item.location ?? "—"}</dd>
            </div>
          </dl>
          <MeetingLink item={item} />
          <div className="mt-4">
            <ItemActions
              item={item}
              index={index}
              count={props.items.length}
              {...props}
            />
          </div>
        </AdminCard>
      ))}
    </div>
  );
}

function MeetingLink({ item }: { item: AdminLmsScheduleItem }) {
  if (!item.meetingUrl || !isSafeLmsMeetingUrl(item.meetingUrl)) return null;
  return (
    <a
      href={item.meetingUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-1 inline-flex max-w-52 items-center gap-1 truncate text-xs text-primary underline"
    >
      پیوند جلسه <ExternalLink className="size-3" aria-hidden="true" />
    </a>
  );
}
