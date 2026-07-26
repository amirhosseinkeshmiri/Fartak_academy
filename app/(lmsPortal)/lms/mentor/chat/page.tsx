import {
  getChatSessions,
  getMentorTeacherContacts,
} from "@/data-layer/lms/chat/getChatSessions";
import { requireMentor } from "@/utils/authGuard";
import { ChatSessionCard } from "@/features/lms/chat/ChatSessionCard";
import { OpenTeacherChatButton } from "@/features/lms/chat/OpenTeacherChatButton";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | پیام‌های منتور" };

export default async function MentorChatListPage() {
  await requireMentor();
  const [sessions, teacherContacts] = await Promise.all([
    getChatSessions(),
    getMentorTeacherContacts(),
  ]);
  const studentSessions = sessions.filter(
    (session) => session.conversation_type === "mentor_student",
  );

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">پیام‌ها</h1>
        <p className="text-sm text-muted-foreground mt-1">
          گفتگو با دانشجویان و استادان دوره‌های مرتبط
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">استادان دوره</h2>
        {teacherContacts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            هنوز دوره‌ای به شما تخصیص داده نشده است.
          </p>
        ) : (
          <div className="divide-y rounded-xl border">
            {teacherContacts.map((contact) => (
              <div
                key={contact.course_id}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium">{contact.course_title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {contact.teacher_id
                      ? `استاد: ${contact.teacher_name}`
                      : "هنوز استاد ارتباطی برای این دوره تعیین نشده است."}
                  </p>
                </div>
                {contact.teacher_id && (
                  <OpenTeacherChatButton
                    courseId={contact.course_id}
                    sessionId={contact.session_id}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">گفتگو با دانشجویان</h2>
        {studentSessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            هنوز مکالمه‌ای با دانشجویان شروع نشده است.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {studentSessions.map((s) => (
              <ChatSessionCard
                key={s.id}
                session={s}
                href={`/lms/mentor/chat/${s.id}`}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
