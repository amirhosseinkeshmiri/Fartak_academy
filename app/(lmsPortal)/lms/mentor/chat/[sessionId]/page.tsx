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
export const metadata: Metadata = { title: "فرتاک | چت" };

export default async function MentorChatPage({
  params,
}: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;

  const authSession = await getSession();
  if (!authSession) redirect("/login");

  let chatMeta: {
    mentorId: string;
    studentId: string | null;
    teacherId: string | null;
    courseId: string;
    conversationType: "mentor_student" | "mentor_teacher";
  };
  try {
    const r = await assertChatAccess(sessionId);
    chatMeta = {
      mentorId: r.mentorId,
      studentId: r.studentId,
      teacherId: r.teacherId,
      courseId: r.courseId,
      conversationType: r.conversationType,
    };
  } catch {
    notFound();
  }

  const otherUserId =
    chatMeta.conversationType === "mentor_teacher"
      ? chatMeta.teacherId
      : chatMeta.studentId;
  if (!otherUserId) notFound();

  const [messages, course, otherUser] = await Promise.all([
    getChatMessages(sessionId),
    db.query<{ title: string }>(`SELECT title FROM lms_courses WHERE id = $1`, [chatMeta.courseId]),
    db.query<{ phone: string; first_name: string | null; last_name: string | null }>(
      `SELECT u.phone, ui.first_name, ui.last_name
         FROM users u LEFT JOIN users_info ui ON ui.user_id = u.id
        WHERE u.id = $1`,
      [otherUserId]
    ),
  ]);

  // Mark incoming messages as read
  await markChatRead(sessionId, authSession.user_id);

  const other = otherUser.rows[0];
  const otherName = other
    ? (other.first_name || other.last_name
        ? `${other.first_name ?? ""} ${other.last_name ?? ""}`.trim()
        : other.phone)
    : chatMeta.conversationType === "mentor_teacher"
      ? "استاد"
      : "دانشجو";

  const myName = authSession.role === "admin" ? "ادمین" : "منتور";

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)]">
      {/* Header */}
      <div className="border-b pb-4 mb-0 flex items-center gap-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Link href="/lms/mentor/chat" className="hover:text-foreground transition-colors">
            پیام‌ها
          </Link>
          <ChevronLeft className="w-4 h-4" />
          <span className="text-foreground font-medium">{otherName}</span>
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
