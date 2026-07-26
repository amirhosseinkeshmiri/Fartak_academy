import { assertChatAccess } from "@/utils/lmsRbac";
import { getChatMessages } from "@/data-layer/lms/chat/getChatMessages";
import { markChatRead } from "@/data-layer/lms/chat/markChatRead";
import { getSession } from "@/data-layer/user/getSession";
import { db } from "@/utils/db";
import { ChatInterface } from "@/features/lms/chat/ChatInterface";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | چت با منتور" };

export default async function StudentChatPage({
  params,
}: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;

  const authSession = await getSession();
  if (!authSession) redirect("/login");

  let chatMeta: { mentorId: string; studentId: string; courseId: string };
  try {
    const r = await assertChatAccess(sessionId);
    if (r.conversationType !== "mentor_student" || !r.studentId) notFound();
    chatMeta = { mentorId: r.mentorId, studentId: r.studentId, courseId: r.courseId };
  } catch {
    notFound();
  }

  const [messages, course, mentorUser] = await Promise.all([
    getChatMessages(sessionId),
    db.query<{ title: string }>(`SELECT title FROM lms_courses WHERE id = $1`, [chatMeta.courseId]),
    db.query<{ phone: string; first_name: string | null; last_name: string | null }>(
      `SELECT u.phone, ui.first_name, ui.last_name
         FROM users u LEFT JOIN users_info ui ON ui.user_id = u.id
        WHERE u.id = $1`,
      [chatMeta.mentorId]
    ),
  ]);

  await markChatRead(sessionId, authSession.user_id);

  const mentor = mentorUser.rows[0];
  const mentorName = mentor
    ? (mentor.first_name || mentor.last_name
        ? `${mentor.first_name ?? ""} ${mentor.last_name ?? ""}`.trim()
        : mentor.phone)
    : "منتور";

  const myName = authSession.role === "admin" ? "ادمین" : "دانشجو";

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)]">
      <div className="border-b pb-4 mb-0 flex items-center gap-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Link href="/dashboard/lms/chat" className="hover:text-foreground transition-colors">
            پیام‌ها
          </Link>
          <ChevronLeft className="w-4 h-4" />
          <span className="text-foreground font-medium">{mentorName}</span>
        </div>
        <span className="text-xs text-muted-foreground">— {course.rows[0]?.title}</span>
      </div>

      <ChatInterface
        sessionId={sessionId}
        currentUserId={authSession.user_id}
        currentUserName={myName}
        initialMessages={messages}
      />
    </div>
  );
}
