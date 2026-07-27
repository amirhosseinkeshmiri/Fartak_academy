"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { TeacherOption } from "@/data-layer/lms/chapters/adminLmsChapters";

type Props = {
  chapterId: string;
  currentTeacherId: string | null;
  teachers: TeacherOption[];
};

function displayName(t: TeacherOption): string {
  if (t.first_name || t.last_name) return `${t.first_name ?? ""} ${t.last_name ?? ""}`.trim();
  return t.phone;
}

export function ChapterTeacherAssign({ chapterId, currentTeacherId, teachers }: Props) {
  const [selected, setSelected]     = useState(currentTeacherId ?? "");
  const [isPending, startTransition] = useTransition();
  const [message, setMessage]        = useState("");

  async function handleAssign() {
    if (!selected) return;
    startTransition(async () => {
      const res = await fetch("/api/lms/admin/assignments/teacher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teacherId: selected, chapterId }),
      });
      setMessage(
        res.ok
          ? "استاد فصل با موفقیت تعیین شد"
          : "تعیین استاد فصل انجام نشد. دوباره تلاش کنید.",
      );
    });
  }

  if (teachers.length === 0) {
    return <span className="text-xs text-muted-foreground">هیچ استادی با نقش teacher وجود ندارد</span>;
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <select
        value={selected}
        onChange={(e) => { setSelected(e.target.value); setMessage(""); }}
        className="border rounded px-2 py-1 text-xs bg-background"
      >
        <option value="">انتخاب استاد...</option>
        {teachers.map((t) => (
          <option key={t.id} value={t.id}>{displayName(t)}</option>
        ))}
      </select>
      <Button size="sm" variant="outline" onClick={handleAssign} disabled={!selected || isPending}>
        {isPending ? "..." : "تخصیص"}
      </Button>
      {message && <span className="text-xs text-green-600 dark:text-green-400">{message}</span>}
    </div>
  );
}
