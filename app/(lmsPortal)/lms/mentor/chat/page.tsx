import { getChatSessions } from "@/data-layer/lms/chat/getChatSessions";
import { requireMentor } from "@/utils/authGuard";
import { ChatSessionCard } from "@/features/lms/chat/ChatSessionCard";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | پیام‌های منتور" };

export default async function MentorChatListPage() {
  await requireMentor();
  const sessions = await getChatSessions();

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">پیام‌ها</h1>
        <p className="text-sm text-muted-foreground mt-1">{sessions.length} مکالمه</p>
      </div>

      {sessions.length === 0 ? (
        <p className="text-muted-foreground">هنوز مکالمه‌ای شروع نشده</p>
      ) : (
        <div className="flex flex-col gap-2">
          {sessions.map((s) => (
            <ChatSessionCard key={s.id} session={s} href={`/lms/mentor/chat/${s.id}`} />
          ))}
        </div>
      )}
    </div>
  );
}
