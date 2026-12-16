import { getMentorStudents, type MentorStudent } from "@/data-layer/lms/rbac/getMentorStudents";
import { getOrCreateChatSession } from "@/data-layer/lms/chat/getChatSessions";
import { getSession } from "@/data-layer/user/getSession";
import { requireMentor } from "@/utils/authGuard";
import { Button } from "@/components/ui/button";
import { MessageCircle, UserCheck } from "lucide-react";
import { redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | دانشجویانم" };

export default async function MentorStudentsPage() {
  await requireMentor();
  const session = await getSession();
  if (!session) redirect("/login");

  const allStudents = await getMentorStudents();

  // Deduplicate by student_id, keeping all courses per student
  const studentMap = new Map<string, { student: MentorStudent; courses: string[] }>();
  for (const s of allStudents) {
    if (!studentMap.has(s.student_id)) {
      studentMap.set(s.student_id, { student: s, courses: [] });
    }
    studentMap.get(s.student_id)!.courses.push(s.course_title);
  }
  const students = [...studentMap.values()];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">دانشجویانم</h1>
        <p className="text-sm text-muted-foreground mt-1">{students.length} دانشجو</p>
      </div>

      {students.length === 0 ? (
        <p className="text-muted-foreground">هنوز دانشجویی تخصیص نیافته</p>
      ) : (
        <div className="border rounded-xl divide-y">
          {students.map(({ student: s, courses }) => {
            const name = s.first_name || s.last_name
              ? `${s.first_name ?? ""} ${s.last_name ?? ""}`.trim()
              : s.phone;
            return (
              <div key={s.student_id} className="px-4 py-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">{name}</p>
                  <p className="text-sm text-muted-foreground">{s.phone}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{courses.join(" / ")}</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Link href={`/lms/mentor/students/${s.student_id}?courseId=${s.course_id}`}>
                    <Button size="sm" variant="outline">
                      <UserCheck className="w-4 h-4 me-1" />
                      پروفایل
                    </Button>
                  </Link>
                  <OpenChatButton
                    mentorId={session.user_id}
                    studentId={s.student_id}
                    courseId={s.course_id}
                  />
                </div>
              </div>
            );
          })}
        </div>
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
      <Button type="submit" variant="outline" size="sm">
        <MessageCircle className="w-4 h-4 me-1" />
        چت
      </Button>
    </form>
  );
}
