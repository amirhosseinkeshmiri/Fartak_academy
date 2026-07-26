import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { assertChatAccess } from "@/utils/lmsRbac";
import { getChatMessages } from "@/data-layer/lms/chat/getChatMessages";
import { markChatRead } from "@/data-layer/lms/chat/markChatRead";
import { getSession } from "@/data-layer/user/getSession";
import { db } from "@/utils/db";
import { ChatInterface } from "@/features/lms/chat/ChatInterface";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | گفتگو با منتور" };

export default async function TeacherChatPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const session = await getSession();
  if (!session) redirect("/login");

  let mentorId: string;
  let courseId: string;
  try {
    const chat = await assertChatAccess(sessionId);
    if (chat.conversationType !== "mentor_teacher") notFound();
    mentorId = chat.mentorId;
    courseId = chat.courseId;
  } catch {
    notFound();
  }

  const [messages, course, mentorResult] = await Promise.all([
    getChatMessages(sessionId),
    db.query<{ title: string }>(
      `SELECT title FROM lms_courses WHERE id = $1`,
      [courseId],
    ),
    db.query<{
      phone: string;
      first_name: string | null;
      last_name: string | null;
    }>(
      `SELECT u.phone, ui.first_name, ui.last_name
         FROM users u
    LEFT JOIN users_info ui ON ui.user_id = u.id
        WHERE u.id = $1`,
      [mentorId],
    ),
  ]);

  await markChatRead(sessionId, session.user_id);

  const mentor = mentorResult.rows[0];
  const mentorName = mentor
    ? `${mentor.first_name ?? ""} ${mentor.last_name ?? ""}`.trim() ||
      mentor.phone
    : "منتور";

  return (
    <div className="flex h-[calc(100vh-6rem)] flex-col">
      <div className="mb-0 flex items-center gap-3 border-b pb-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Link
            href="/lms/teacher/chat"
            className="transition-colors hover:text-foreground"
          >
            پیام‌ها
          </Link>
          <ChevronLeft className="h-4 w-4" />
          <span className="font-medium text-foreground">{mentorName}</span>
        </div>
        <span className="text-xs text-muted-foreground">
          — {course.rows[0]?.title}
        </span>
      </div>

      <ChatInterface
        sessionId={sessionId}
        currentUserId={session.user_id}
        currentUserName={session.role === "admin" ? "ادمین" : "استاد"}
        initialMessages={messages}
      />
    </div>
  );
}
