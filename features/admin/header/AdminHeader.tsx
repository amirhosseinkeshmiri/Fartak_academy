import Logo from "@/components/shared/Logo";
import Themetoggle from "@/components/shared/Themetoggle/Themetoggle";
import { Shield } from "lucide-react";

export default function AdminHeader() {
  return (
    <header className="border-b bg-white dark:bg-slate-950 fixed z-50 w-full h-16">
      <div className="flex items-center justify-between px-10 h-full">
        <div className="flex items-center gap-2 text-primary font-bold">
          <Shield className="w-5 h-5" />
          <span>پنل مدیریت</span>
        </div>
        <Logo width="130px" />
        <Themetoggle />
      </div>
    </header>
  );
}
