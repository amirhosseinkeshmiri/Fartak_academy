import type { Metadata } from "next";
import { getChatSessions } from "@/data-layer/lms/chat/getChatSessions";
import { requireTeacher } from "@/utils/authGuard";
import { ChatSessionCard } from "@/features/lms/chat/ChatSessionCard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | پیام‌های منتورها" };

export default async function TeacherChatListPage() {
  await requireTeacher();
  const sessions = await getChatSessions();

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">پیام‌های منتورها</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          گفتگوهای دوره‌هایی که به‌عنوان استاد ارتباطی آن‌ها تعیین شده‌اید
        </p>
      </div>

      {sessions.length === 0 ? (
        <div className="rounded-xl border px-5 py-12 text-center text-sm text-muted-foreground">
          هنوز گفتگویی از طرف منتورهای دوره‌ها شروع نشده است.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {sessions.map((session) => (
            <ChatSessionCard
              key={session.id}
              session={session}
              href={`/lms/teacher/chat/${session.id}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
