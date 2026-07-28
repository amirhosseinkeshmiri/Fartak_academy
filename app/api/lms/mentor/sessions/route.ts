import { NextResponse } from "next/server";
import { requireMentor } from "@/utils/authGuard";
import { assertMentorForStudentCourse } from "@/utils/lmsRbac";
import { getMentorSessions, logMentorSession } from "@/data-layer/lms/mentor/getMentorSessions";

// GET /api/lms/mentor/sessions?studentId=...  (optional filter)
export async function GET(req: Request) {
  try {
    const session   = await requireMentor();
    const studentId = new URL(req.url).searchParams.get("studentId") ?? undefined;
    const courseId = new URL(req.url).searchParams.get("courseId") ?? undefined;
    if (studentId && !courseId) {
      return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });
    }
    if (studentId && courseId) {
      await assertMentorForStudentCourse(studentId, courseId);
    }
    const sessions  = await getMentorSessions(session.user_id, studentId, courseId);
    return NextResponse.json({ sessions });
  } catch {
    return NextResponse.json({ error: "دسترسی مجاز نیست." }, { status: 403 });
  }
}

// POST /api/lms/mentor/sessions — body: { studentId, courseId?, sessionDate, durationMin?, topic?, notes? }
export async function POST(req: Request) {
  try {
    const session = await requireMentor();
    const body    = await req.json();
    const { studentId, courseId, sessionDate, durationMin, topic, notes } = body;

    if (!studentId || !courseId || !sessionDate) {
      return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });
    }
    await assertMentorForStudentCourse(studentId, courseId);

    const id = await logMentorSession({
      mentorId:    session.user_id,
      studentId,
      courseId,
      sessionDate,
      durationMin: durationMin ? Number(durationMin) : null,
      topic,
      notes,
    });
    return NextResponse.json({ id });
  } catch {
    return NextResponse.json({ error: "دسترسی مجاز نیست." }, { status: 403 });
  }
}
