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
export const metadata: Metadata = { title: "فرتاک | گفت‌وگو با منتور" };

export default async function StudentConversationPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const user = await getSession();
  if (!user) redirect("/login");

  let access;
  try {
    access = await assertChatAccess(sessionId);
    if (
      user.role !== "user" ||
      access.conversationType !== "mentor_student" ||
      access.studentId !== user.user_id
    ) {
      notFound();
    }
  } catch {
    notFound();
  }

  const [messages, context] = await Promise.all([
    getChatMessages(sessionId),
    db.query<{ course_title: string; mentor_name: string }>(
      `SELECT
         course.title AS course_title,
         COALESCE(
           NULLIF(TRIM(COALESCE(info.first_name, '') || ' ' || COALESCE(info.last_name, '')), ''),
           mentor.phone
         ) AS mentor_name
       FROM lms_courses course
       JOIN users mentor ON mentor.id = $2
       LEFT JOIN users_info info ON info.user_id = mentor.id
       WHERE course.id = $1`,
      [access.courseId, access.mentorId],
    ),
  ]);
  await markChatRead(sessionId, user.user_id);
  const details = context.rows[0];

  return (
    <div className="flex h-[calc(100vh-6rem)] min-w-0 flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b pb-4">
        <Link
          href="/dashboard/messages"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          گفت‌وگوها
          <ChevronLeft className="size-4" aria-hidden="true" />
        </Link>
        <div>
          <h1 className="font-semibold">{details?.mentor_name ?? "منتور"}</h1>
          <p className="text-xs text-muted-foreground">
            {details?.course_title}
            {" — "}
            {access.isActive ? "گفت‌وگوی فعال" : "گفت‌وگوی قبلی"}
          </p>
        </div>
      </header>
      <ChatInterface
        sessionId={sessionId}
        currentUserId={user.user_id}
        currentUserName="دانشجو"
        initialMessages={messages}
        readOnly={!access.canSend}
        readOnlyMessage="این گفت‌وگو به پایان رسیده است. پیام‌های قبلی برای شما قابل مشاهده می‌مانند."
      />
    </div>
  );
}
