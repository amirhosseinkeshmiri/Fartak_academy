import { getLmsProfile } from "@/data-layer/lms/profile/getLmsProfile";
import { getStudentProgress } from "@/data-layer/lms/mentor/getStudentProgress";
import { getSession } from "@/data-layer/user/getSession";
import { LmsProfileView } from "@/features/lms/profile/LmsProfileView";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | پروفایل توانا" };

export default async function MyLmsProfilePage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const [profile, courses] = await Promise.all([
    getLmsProfile(session.user_id),
    getStudentProgress(session.user_id),
  ]);

  if (!profile) redirect("/dashboard");

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <div className="flex items-center gap-2">
        <Link
          href="/dashboard/lms"
          className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
        >
          <ArrowRight className="w-3.5 h-3.5" /> توانای من
        </Link>
        <span className="text-muted-foreground/40">/</span>
        <span className="text-sm">پروفایل من</span>
      </div>

      <LmsProfileView profile={profile} courses={courses} />
    </div>
  );
}
