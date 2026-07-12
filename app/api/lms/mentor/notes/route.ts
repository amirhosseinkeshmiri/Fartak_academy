import { NextResponse } from "next/server";
import { requireMentor } from "@/utils/authGuard";
import { assertMentorForStudent } from "@/utils/lmsRbac";
import { getMentorNote, saveMentorNote } from "@/data-layer/lms/mentor/getMentorNotes";

// GET /api/lms/mentor/notes?studentId=...
export async function GET(req: Request) {
  try {
    const session    = await requireMentor();
    const studentId  = new URL(req.url).searchParams.get("studentId");
    if (!studentId) return NextResponse.json({ error: "studentId required" }, { status: 400 });

    await assertMentorForStudent(studentId);
    const note = await getMentorNote(session.user_id, studentId);
    return NextResponse.json({ content: note?.content ?? "", updated_at: note?.updated_at ?? null });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Forbidden" }, { status: 403 });
  }
}

// POST /api/lms/mentor/notes  — body: { studentId, content }
export async function POST(req: Request) {
  try {
    const session = await requireMentor();
    const { studentId, content } = await req.json();
    if (!studentId) return NextResponse.json({ error: "studentId required" }, { status: 400 });

    await assertMentorForStudent(studentId);
    await saveMentorNote(session.user_id, studentId, content ?? "");
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Forbidden" }, { status: 403 });
  }
}
