import { TeacherSidebar } from "@/features/lms/teacher/TeacherSidebar";

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TeacherSidebar />
      <div className="px-10 pb-10 mx-auto pt-24 md:mr-52">{children}</div>
    </>
  );
}
