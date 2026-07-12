import { NextResponse } from "next/server";
import { requireMentor } from "@/utils/authGuard";
import { assertMentorForStudent } from "@/utils/lmsRbac";
import { getMentorSessions, logMentorSession } from "@/data-layer/lms/mentor/getMentorSessions";

// GET /api/lms/mentor/sessions?studentId=...  (optional filter)
export async function GET(req: Request) {
  try {
    const session   = await requireMentor();
    const studentId = new URL(req.url).searchParams.get("studentId") ?? undefined;
    const sessions  = await getMentorSessions(session.user_id, studentId);
    return NextResponse.json({ sessions });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Forbidden" }, { status: 403 });
  }
}

// POST /api/lms/mentor/sessions — body: { studentId, courseId?, sessionDate, durationMin?, topic?, notes? }
export async function POST(req: Request) {
  try {
    const session = await requireMentor();
    const body    = await req.json();
    const { studentId, courseId, sessionDate, durationMin, topic, notes } = body;

    if (!studentId || !sessionDate) {
      return NextResponse.json({ error: "studentId and sessionDate required" }, { status: 400 });
    }
    await assertMentorForStudent(studentId);

    const id = await logMentorSession({
      mentorId:    session.user_id,
      studentId,
      courseId:    courseId || null,
      sessionDate,
      durationMin: durationMin ? Number(durationMin) : null,
      topic,
      notes,
    });
    return NextResponse.json({ id });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Forbidden" }, { status: 403 });
  }
}
