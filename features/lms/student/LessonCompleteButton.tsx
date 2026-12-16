"use client";

import { useState } from "react";
import { CheckCircle, Circle } from "lucide-react";

type Props = {
  lessonId: string;
  initiallyCompleted: boolean;
};

export function LessonCompleteButton({ lessonId, initiallyCompleted }: Props) {
  const [completed, setCompleted] = useState(initiallyCompleted);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function toggle() {
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/lms/user/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId, completed: !completed }),
      });
      if (!res.ok) throw new Error();
      const json = await res.json();
      setCompleted(json.completed);
    } catch {
      setError("ثبت وضعیت درس انجام نشد.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        onClick={toggle}
        disabled={loading}
        title={
          completed
            ? "علامت‌گذاری به عنوان ناتمام"
            : "علامت‌گذاری به عنوان تکمیل‌شده"
        }
        className="flex items-center gap-1.5 text-xs transition-colors disabled:opacity-50"
      >
        {completed ? (
          <CheckCircle className="w-5 h-5 text-green-500" />
        ) : (
          <Circle className="w-5 h-5 text-muted-foreground" />
        )}
        <span
          className={
            completed
              ? "text-green-600 dark:text-green-400"
              : "text-muted-foreground"
          }
        >
          {completed ? "تکمیل شد" : "تکمیل نشده"}
        </span>
      </button>
      {error && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
