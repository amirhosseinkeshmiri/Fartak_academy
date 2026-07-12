import { MentorSidebar } from "@/features/lms/mentor/MentorSidebar";

export default function MentorLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <MentorSidebar />
      <div className="px-10 pb-10 mx-auto pt-24 md:mr-52">{children}</div>
    </>
  );
}
