"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";
import type { MentorSessionRow } from "@/data-layer/lms/mentor/getMentorSessions";

type Props = {
  studentId: string;
  courses: { id: string; title: string }[];
  initialSessions: MentorSessionRow[];
};

export function SessionLogForm({ studentId, courses, initialSessions }: Props) {
  const [sessions, setSessions]   = useState<MentorSessionRow[]>(initialSessions);
  const [open, setOpen]           = useState(false);
  const [saving, setSaving]       = useState(false);
  const [error, setError]         = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState({
    sessionDate: today,
    durationMin: "",
    topic: "",
    courseId: "",
    notes: "",
  });

  async function handleSubmit() {
    setSaving(true);
    setError(null);
    const selectedCourseId = form.courseId || courses[0]?.id;
    if (!selectedCourseId) {
      setError("دوره مرتبط مشخص نیست.");
      setSaving(false);
      return;
    }
    try {
      const r = await fetch("/api/lms/mentor/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          courseId: selectedCourseId,
          sessionDate: form.sessionDate,
          durationMin: form.durationMin ? Number(form.durationMin) : null,
          topic:       form.topic || null,
          notes:       form.notes || null,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);

      const fresh = await fetch(
        `/api/lms/mentor/sessions?studentId=${studentId}&courseId=${selectedCourseId}`,
      );
      const fj: { sessions: MentorSessionRow[] } = await fresh.json();
      setSessions(fj.sessions);
      setForm({ sessionDate: today, durationMin: "", topic: "", courseId: "", notes: "" });
      setOpen(false);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "خطا");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(sessionId: string) {
    if (!confirm("این جلسه حذف شود؟")) return;
    await fetch(`/api/lms/mentor/sessions/${sessionId}`, { method: "DELETE" });
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">جلسات پشتیبانی ({sessions.length})</h3>
        <Button size="sm" variant="outline" onClick={() => setOpen((v) => !v)}>
          <Plus className="w-3.5 h-3.5 me-1" />
          ثبت جلسه
        </Button>
      </div>

      {open && (
        <div className="border rounded-xl p-4 flex flex-col gap-3 bg-muted/20">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium">تاریخ *</label>
              <input
                type="date"
                value={form.sessionDate}
                onChange={(e) => setForm({ ...form, sessionDate: e.target.value })}
                className="border rounded-lg px-3 py-2 text-sm bg-background"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium">مدت (دقیقه)</label>
              <input
                type="number"
                min={1}
                value={form.durationMin}
                onChange={(e) => setForm({ ...form, durationMin: e.target.value })}
                placeholder="مثلاً ۶۰"
                className="border rounded-lg px-3 py-2 text-sm bg-background"
              />
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium">دوره مرتبط</label>
            <select
              value={form.courseId}
              onChange={(e) => setForm({ ...form, courseId: e.target.value })}
              className="border rounded-lg px-3 py-2 text-sm bg-background"
            >
              <option value="">عمومی</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium">موضوع</label>
            <input
              type="text"
              value={form.topic}
              onChange={(e) => setForm({ ...form, topic: e.target.value })}
              placeholder="موضوع جلسه..."
              className="border rounded-lg px-3 py-2 text-sm bg-background"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium">یادداشت جلسه</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="خلاصه مذاکرات، اقدامات..."
              className="border rounded-lg px-3 py-2 text-sm bg-background resize-none"
            />
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
          <div className="flex gap-2">
            <Button size="sm" onClick={handleSubmit} disabled={saving}>
              {saving ? "ذخیره..." : "ثبت جلسه"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setOpen(false)}>انصراف</Button>
          </div>
        </div>
      )}

      {sessions.length === 0 ? (
        <p className="text-sm text-muted-foreground">هنوز جلسه‌ای ثبت نشده</p>
      ) : (
        <div className="border rounded-xl divide-y">
          {sessions.map((s) => (
            <div key={s.id} className="px-4 py-3 flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium">
                    {new Date(s.session_date).toLocaleDateString("fa-IR")}
                  </span>
                  {s.duration_min && (
                    <span className="text-xs text-muted-foreground">{s.duration_min} دقیقه</span>
                  )}
                  {s.course_title && (
                    <span className="text-xs bg-muted px-2 py-0.5 rounded-full">{s.course_title}</span>
                  )}
                </div>
                {s.topic && <p className="text-sm mt-0.5">{s.topic}</p>}
                {s.notes && (
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{s.notes}</p>
                )}
              </div>
              <button
                onClick={() => handleDelete(s.id)}
                aria-label="حذف جلسه"
                className="text-muted-foreground hover:text-destructive transition-colors shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
