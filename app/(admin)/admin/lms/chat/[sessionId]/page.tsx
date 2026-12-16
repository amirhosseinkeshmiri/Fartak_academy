import { notFound } from "next/navigation";
import Link from "next/link";
import { assertChatAccess } from "@/utils/lmsRbac";
import { getChatMessages } from "@/data-layer/lms/chat/getChatMessages";
import { requireAdmin } from "@/utils/authGuard";
import { db } from "@/utils/db";
import { ChatInterface } from "@/features/lms/chat/ChatInterface";

export const dynamic = "force-dynamic";

export default async function AdminChatInspectionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const admin = await requireAdmin();
  const { sessionId } = await params;
  let access;
  try {
    access = await assertChatAccess(sessionId);
    if (access.conversationType !== "mentor_student") notFound();
  } catch {
    notFound();
  }
  const [messages, context] = await Promise.all([
    getChatMessages(sessionId),
    db.query<{ course_title: string; mentor_name: string; student_name: string }>(
      `SELECT
         course.title AS course_title,
         COALESCE(mentor_info.first_name, mentor.phone) AS mentor_name,
         COALESCE(student_info.first_name, student.phone) AS student_name
       FROM lms_courses course
       JOIN users mentor ON mentor.id = $2
       JOIN users student ON student.id = $3
       LEFT JOIN users_info mentor_info ON mentor_info.user_id = mentor.id
       LEFT JOIN users_info student_info ON student_info.user_id = student.id
       WHERE course.id = $1`,
      [access.courseId, access.mentorId, access.studentId],
    ),
  ]);
  const details = context.rows[0];
  return (
    <div className="flex h-[calc(100vh-8rem)] min-w-0 flex-col">
      <header className="border-b pb-4">
        <Link
          href="/admin/courses"
          className="text-sm text-primary hover:underline"
        >
          بازگشت به دوره‌ها
        </Link>
        <h1 className="mt-2 text-xl font-bold">مشاهده گفت‌وگو</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {details?.course_title} — {details?.student_name} و{" "}
          {details?.mentor_name} — {access.isActive ? "فعال" : "گفت‌وگوی قبلی"}
        </p>
      </header>
      <ChatInterface
        sessionId={sessionId}
        currentUserId={admin.user_id}
        currentUserName="مدیر"
        initialMessages={messages}
        readOnly
        readOnlyMessage="مدیر فقط می‌تواند تاریخچه این گفت‌وگو را مشاهده کند."
      />
    </div>
  );
}
