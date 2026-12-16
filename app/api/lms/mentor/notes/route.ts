import { NextResponse } from "next/server";
import { requireMentor } from "@/utils/authGuard";
import { assertMentorForStudentCourse } from "@/utils/lmsRbac";
import { getMentorNote, saveMentorNote } from "@/data-layer/lms/mentor/getMentorNotes";

// GET /api/lms/mentor/notes?studentId=...
export async function GET(req: Request) {
  try {
    const session    = await requireMentor();
    const studentId  = new URL(req.url).searchParams.get("studentId");
    const courseId = new URL(req.url).searchParams.get("courseId");
    if (!studentId || !courseId) return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });

    await assertMentorForStudentCourse(studentId, courseId);
    const note = await getMentorNote(session.user_id, studentId);
    return NextResponse.json({ content: note?.content ?? "", updated_at: note?.updated_at ?? null });
  } catch {
    return NextResponse.json({ error: "دسترسی مجاز نیست." }, { status: 403 });
  }
}

// POST /api/lms/mentor/notes  — body: { studentId, content }
export async function POST(req: Request) {
  try {
    const session = await requireMentor();
    const { studentId, courseId, content } = await req.json();
    if (!studentId || !courseId) return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });

    await assertMentorForStudentCourse(studentId, courseId);
    await saveMentorNote(session.user_id, studentId, content ?? "");
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "دسترسی مجاز نیست." }, { status: 403 });
  }
}
