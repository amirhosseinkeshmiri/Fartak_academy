import { getMentorStudents } from "@/data-layer/lms/rbac/getMentorStudents";
import { getChatSessions } from "@/data-layer/lms/chat/getChatSessions";
import { getOrCreateChatSession } from "@/data-layer/lms/chat/getChatSessions";
import { getMentorSessions } from "@/data-layer/lms/mentor/getMentorSessions";
import { requireMentor } from "@/utils/authGuard";
import { getSession } from "@/data-layer/user/getSession";
import { ChatSessionCard } from "@/features/lms/chat/ChatSessionCard";
import { Users, MessageCircle, CalendarDays, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | داشبورد منتور" };

export default async function MentorDashboardPage() {
  await requireMentor();
  const authSession = await getSession();
  if (!authSession) redirect("/login");

  const [students, chatSessions, mentorSessions] = await Promise.all([
    getMentorStudents(),
    getChatSessions(),
    getMentorSessions(authSession.user_id),
  ]);

  // Unique students (deduplicated across courses)
  const uniqueStudents = [...new Map(students.map((s) => [s.student_id, s])).values()];
  const totalUnread    = chatSessions.reduce((n, s) => n + (s.unread_count ?? 0), 0);
  const thisMonth      = mentorSessions.filter((s) => {
    const d = new Date(s.session_date);
    const now = new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }).length;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold">داشبورد منتور</h1>
        <p className="text-sm text-muted-foreground mt-1">
          پشتیبانی دانشجویان، ثبت جلسات و یادداشت‌برداری
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "دانشجویان",      value: uniqueStudents.length, icon: Users },
          { label: "جلسات کل",        value: mentorSessions.length,  icon: CalendarDays },
          { label: "جلسات این ماه",  value: thisMonth,              icon: CalendarDays },
          { label: "مکالمات",         value: chatSessions.length,    icon: MessageCircle },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="border rounded-xl p-4 flex items-center gap-3">
            <Icon className="w-7 h-7 text-primary/60 shrink-0" />
            <div>
              <p className="text-xl font-bold">{value}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {totalUnread > 0 && (
        <div className="flex items-center gap-3 border border-primary/30 bg-primary/5 rounded-xl px-4 py-3 text-sm">
          <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold text-xs shrink-0">
            {totalUnread}
          </div>
          <span>
            پیام خوانده‌نشده دارید.{" "}
            <Link href="/lms/mentor/chat" className="text-primary hover:underline">مشاهده</Link>
          </span>
        </div>
      )}

      {/* Students */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">دانشجویانم ({uniqueStudents.length})</h2>
          <Link href="/lms/mentor/students">
            <Button variant="outline" size="sm">همه</Button>
          </Link>
        </div>
        {uniqueStudents.length === 0 ? (
          <p className="text-sm text-muted-foreground">هنوز دانشجویی تخصیص نیافته</p>
        ) : (
          <div className="border rounded-xl divide-y">
            {uniqueStudents.slice(0, 5).map((s) => {
              const name = s.first_name || s.last_name
                ? `${s.first_name ?? ""} ${s.last_name ?? ""}`.trim()
                : s.phone;
              return (
                <div key={s.student_id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-sm">{name}</p>
                    <p className="text-xs text-muted-foreground">{s.phone}</p>
                  </div>
                  <div className="flex gap-2">
                    <Link href={`/lms/mentor/students/${s.student_id}?courseId=${s.course_id}`}>
                      <Button size="sm" variant="outline">
                        <UserCheck className="w-3.5 h-3.5 me-1" />
                        پروفایل
                      </Button>
                    </Link>
                    <OpenChatButton
                      mentorId={authSession.user_id}
                      studentId={s.student_id}
                      courseId={s.course_id}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent sessions */}
      {mentorSessions.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">جلسات اخیر</h2>
            <Link href="/lms/mentor/sessions">
              <Button variant="outline" size="sm">همه</Button>
            </Link>
          </div>
          <div className="border rounded-xl divide-y">
            {mentorSessions.slice(0, 5).map((s) => (
              <div key={s.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium">
                      {new Date(s.session_date).toLocaleDateString("fa-IR")}
                    </span>
                    <span className="text-xs text-muted-foreground">{s.student_name}</span>
                    {s.duration_min && (
                      <span className="text-xs text-muted-foreground">{s.duration_min} دقیقه</span>
                    )}
                  </div>
                  {s.topic && <p className="text-xs text-muted-foreground mt-0.5">{s.topic}</p>}
                </div>
                <Link href={`/lms/mentor/students/${s.student_id}?courseId=${s.course_id}`}>
                  <Button size="sm" variant="ghost">مشاهده</Button>
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recent chats */}
      {chatSessions.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">مکالمات اخیر</h2>
            <Link href="/lms/mentor/chat">
              <Button variant="outline" size="sm">همه</Button>
            </Link>
          </div>
          {chatSessions.slice(0, 3).map((s) => (
            <ChatSessionCard key={s.id} session={s} href={`/lms/mentor/chat/${s.id}`} />
          ))}
        </section>
      )}
    </div>
  );
}

async function OpenChatButton({ mentorId, studentId, courseId }: { mentorId: string; studentId: string; courseId: string }) {
  async function openChat() {
    "use server";
    const sessionId = await getOrCreateChatSession(mentorId, studentId, courseId);
    redirect(`/lms/mentor/chat/${sessionId}`);
  }
  return (
    <form action={openChat}>
      <Button type="submit" size="sm" variant="outline">
        <MessageCircle className="w-3.5 h-3.5 me-1" />
        چت
      </Button>
    </form>
  );
}
