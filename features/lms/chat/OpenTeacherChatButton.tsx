"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  courseId: string;
  sessionId: string | null;
};

export function OpenTeacherChatButton({ courseId, sessionId }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function openChat() {
    if (sessionId) {
      router.push(`/lms/mentor/chat/${sessionId}`);
      return;
    }

    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/lms/chat/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationType: "mentor_teacher",
          courseId,
        }),
      });
      const body = await response.json();
      if (!response.ok || !body.sessionId) {
        throw new Error(
          body.error?.message ?? "ایجاد گفتگو با استاد انجام نشد.",
        );
      }
      router.push(`/lms/mentor/chat/${body.sessionId}`);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "خطای نامشخص در ایجاد گفتگو",
      );
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        size="sm"
        onClick={() => void openChat()}
        disabled={pending}
      >
        <MessageCircle className="me-1 h-4 w-4" />
        {pending ? "در حال ایجاد..." : sessionId ? "ادامه گفتگو" : "شروع گفتگو"}
      </Button>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
