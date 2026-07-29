import { getLmsProfile } from "@/data-layer/lms/profile/getLmsProfile";
import { getStudentProgress } from "@/data-layer/lms/mentor/getStudentProgress";
import { getSession } from "@/data-layer/user/getSession";
import { LmsProfileView } from "@/features/lms/profile/LmsProfileView";
import { getMentorStudents } from "@/data-layer/lms/rbac/getMentorStudents";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | پروفایل کاربر" };

type Props = { params: Promise<{ userId: string }> };

export default async function LmsUserProfilePage({ params }: Props) {
  const { userId } = await params;
  const session = await getSession();
  if (!session) redirect("/login");

  const isAdmin = session.role === "admin";
  const isMentor = session.role === "mentor";
  const isSelf = session.user_id === userId;

  if (!isAdmin && !isSelf) {
    if (isMentor) {
      // Verify this user is actually a student of this mentor
      const myStudents = await getMentorStudents();
      const allowed = myStudents.some((s) => s.student_id === userId);
      if (!allowed) redirect("/lms/mentor");
    } else {
      redirect("/dashboard");
    }
  }

  const [profile, courses] = await Promise.all([
    getLmsProfile(userId),
    getStudentProgress(userId),
  ]);

  if (!profile) notFound();

  const backHref = isAdmin
    ? "/admin/lms/enrollments"
    : isMentor
      ? "/lms/mentor/students"
      : "/dashboard/lms";
  const backLabel = isAdmin
    ? "دسترسی آموزشی"
    : isMentor
      ? "دانشجویانم"
      : "توانای من";

  return (
    <div className="flex flex-col gap-6 max-w-2xl px-6 md:px-10 pt-24 pb-10 mx-auto">
      <div className="flex items-center gap-2">
        <Link
          href={backHref}
          className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
        >
          <ArrowRight className="w-3.5 h-3.5" /> {backLabel}
        </Link>
        <span className="text-muted-foreground/40">/</span>
        <span className="text-sm">پروفایل</span>
      </div>

      <LmsProfileView profile={profile} courses={courses} />
    </div>
  );
}
