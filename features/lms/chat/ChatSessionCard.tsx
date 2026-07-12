"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";
import type { ChatSessionRow } from "@/data-layer/lms/chat/getChatSessions";

type Props = {
  session: ChatSessionRow;
  href: string;
};

export function ChatSessionCard({ session: s, href }: Props) {
  return (
    <Link href={href}>
      <div className="border rounded-xl p-4 hover:bg-muted/40 transition-colors flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
          <MessageCircle className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="font-medium text-sm truncate">{s.other_name}</p>
            {s.unread_count > 0 && (
              <span className="bg-primary text-primary-foreground text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center shrink-0">
                {s.unread_count > 9 ? "9+" : s.unread_count}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">{s.course_title}</p>
          {s.last_message && (
            <p className="text-xs text-muted-foreground mt-1 truncate">{s.last_message}</p>
          )}
        </div>
        {s.last_message_at && (
          <span className="text-xs text-muted-foreground shrink-0">
            {new Date(s.last_message_at).toLocaleDateString("fa-IR")}
          </span>
        )}
      </div>
    </Link>
  );
}
