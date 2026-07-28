import { getMentorSessions } from "@/data-layer/lms/mentor/getMentorSessions";
import { requireMentor } from "@/utils/authGuard";
import { getSession } from "@/data-layer/user/getSession";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | جلسات" };

export default async function MentorSessionsPage() {
  await requireMentor();
  const authSession = await getSession();
  if (!authSession) redirect("/login");

  const sessions = await getMentorSessions(authSession.user_id);

  // Group by month
  const byMonth: Record<string, typeof sessions> = {};
  for (const s of sessions) {
    const d     = new Date(s.session_date);
    const key   = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (!byMonth[key]) byMonth[key] = [];
    byMonth[key].push(s);
  }

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">تاریخچه جلسات</h1>
        <p className="text-sm text-muted-foreground mt-1">{sessions.length} جلسه کل</p>
      </div>

      {sessions.length === 0 ? (
        <div className="border rounded-xl p-10 text-center text-muted-foreground text-sm">
          هنوز جلسه‌ای ثبت نشده — از پروفایل دانشجو جلسه ثبت کنید
        </div>
      ) : (
        Object.entries(byMonth).map(([month, monthSessions]) => {
          const [yr, mo] = month.split("-");
          const label    = new Date(`${yr}-${mo}-01`).toLocaleDateString("fa-IR", { year: "numeric", month: "long" });
          return (
            <section key={month} className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold text-muted-foreground">{label} ({monthSessions.length} جلسه)</h2>
              <div className="border rounded-xl divide-y">
                {monthSessions.map((s) => (
                  <div key={s.id} className="px-4 py-3 flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium">
                          {new Date(s.session_date).toLocaleDateString("fa-IR")}
                        </span>
                        <Link
                          href={`/lms/mentor/students/${s.student_id}?courseId=${s.course_id}`}
                          className="text-xs text-primary hover:underline"
                        >
                          {s.student_name}
                        </Link>
                        {s.duration_min && (
                          <span className="text-xs text-muted-foreground">{s.duration_min} دقیقه</span>
                        )}
                        {s.course_title && (
                          <span className="text-xs bg-muted px-2 py-0.5 rounded-full">{s.course_title}</span>
                        )}
                      </div>
                      {s.topic && <p className="text-sm mt-0.5">{s.topic}</p>}
                      {s.notes && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{s.notes}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
