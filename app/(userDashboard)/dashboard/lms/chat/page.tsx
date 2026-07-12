import { getChatSessions } from "@/data-layer/lms/chat/getChatSessions";
import { requireAuth } from "@/utils/authGuard";
import { ChatSessionCard } from "@/features/lms/chat/ChatSessionCard";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | پیام‌ها" };

export default async function StudentChatListPage() {
  await requireAuth();
  const sessions = await getChatSessions();

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">پیام‌ها</h1>
        <p className="text-sm text-muted-foreground mt-1">
          گفتگوی شما با منتورتان
        </p>
      </div>

      {sessions.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-sm">
          هنوز مکالمه‌ای با منتور ندارید
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {sessions.map((s) => (
            <ChatSessionCard key={s.id} session={s} href={`/dashboard/lms/chat/${s.id}`} />
          ))}
        </div>
      )}
    </div>
  );
}
