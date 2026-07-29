import Logo from "@/components/shared/Logo";
import Themetoggle from "@/components/shared/Themetoggle/Themetoggle";
import { GraduationCap } from "lucide-react";

export default function LmsPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <header className="border-b bg-white dark:bg-slate-950 fixed z-50 w-full h-16">
        <div className="flex items-center justify-between px-10 h-full">
          <div className="flex items-center gap-2 text-primary font-bold">
            <GraduationCap className="w-5 h-5" />
            <span>پورتال توانا</span>
          </div>
          <Logo width="130px" />
          <Themetoggle />
        </div>
      </header>
      {children}
    </>
  );
}
