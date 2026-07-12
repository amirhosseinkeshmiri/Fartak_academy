"use client";

import { useState } from "react";
import { CheckCircle, Circle } from "lucide-react";

type Props = {
  lessonId: string;
  initiallyCompleted: boolean;
};

export function LessonCompleteButton({ lessonId, initiallyCompleted }: Props) {
  const [completed, setCompleted] = useState(initiallyCompleted);
  const [loading,   setLoading]   = useState(false);

  async function toggle() {
    setLoading(true);
    const res = await fetch("/api/lms/user/progress", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ lessonId, completed: !completed }),
    });
    if (res.ok) {
      const json = await res.json();
      setCompleted(json.completed);
    }
    setLoading(false);
  }

  return (
    <button
      onClick={toggle}
      disabled={loading}
      title={completed ? "علامت‌گذاری به عنوان ناتمام" : "علامت‌گذاری به عنوان تکمیل‌شده"}
      className="flex items-center gap-1.5 text-xs transition-colors disabled:opacity-50"
    >
      {completed ? (
        <CheckCircle className="w-5 h-5 text-green-500" />
      ) : (
        <Circle className="w-5 h-5 text-muted-foreground" />
      )}
      <span className={completed ? "text-green-600 dark:text-green-400" : "text-muted-foreground"}>
        {completed ? "تکمیل شد" : "تکمیل نشده"}
      </span>
    </button>
  );
}
