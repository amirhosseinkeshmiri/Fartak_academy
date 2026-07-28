"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Save, CheckCircle } from "lucide-react";

type Props = {
  studentId: string;
  courseId: string;
  initialContent: string;
  initialUpdatedAt: string | null;
};

export function MentorNoteEditor({ studentId, courseId, initialContent, initialUpdatedAt }: Props) {
  const [content, setContent]   = useState(initialContent);
  const [saved, setSaved]       = useState(false);
  const [saving, setSaving]     = useState(false);
  const [updatedAt, setUpdatedAt] = useState(initialUpdatedAt);
  const [error, setError]       = useState<string | null>(null);
  const autoSaveRef             = useRef<ReturnType<typeof setTimeout> | null>(null);

  const save = useCallback(async (text: string) => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const r = await fetch("/api/lms/mentor/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, courseId, content: text }),
      });
      if (!r.ok) throw new Error((await r.json()).error);
      setSaved(true);
      setUpdatedAt(new Date().toISOString());
      setTimeout(() => setSaved(false), 3000);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "خطا در ذخیره");
    } finally {
      setSaving(false);
    }
  }, [studentId, courseId]);

  // Auto-save 2s after last keystroke
  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const val = e.target.value;
    setContent(val);
    if (autoSaveRef.current) clearTimeout(autoSaveRef.current);
    autoSaveRef.current = setTimeout(() => save(val), 2000);
  }

  useEffect(() => () => { if (autoSaveRef.current) clearTimeout(autoSaveRef.current); }, []);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">یادداشت‌های خصوصی</h3>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {updatedAt && <span>آخرین ذخیره: {new Date(updatedAt).toLocaleDateString("fa-IR")}</span>}
          {saved && (
            <span className="flex items-center gap-1 text-green-600">
              <CheckCircle className="w-3 h-3" /> ذخیره شد
            </span>
          )}
        </div>
      </div>
      <textarea
        value={content}
        onChange={handleChange}
        placeholder="یادداشت‌های خصوصی شما درباره این دانشجو اینجا ذخیره می‌شود..."
        rows={6}
        className="resize-none border rounded-xl px-4 py-3 text-sm bg-muted/30 focus:outline-none focus:ring-2 focus:ring-primary/30 w-full"
      />
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex justify-end">
        <Button size="sm" variant="outline" onClick={() => save(content)} disabled={saving}>
          <Save className="w-3.5 h-3.5 me-1" />
          {saving ? "ذخیره..." : "ذخیره"}
        </Button>
      </div>
    </div>
  );
}
