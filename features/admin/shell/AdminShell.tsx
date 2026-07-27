"use client";

import { useEffect, useState } from "react";
import { Menu, Shield } from "lucide-react";
import { usePathname } from "next/navigation";
import Logo from "@/components/shared/Logo";
import Themetoggle from "@/components/shared/Themetoggle/Themetoggle";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { AdminNavigation } from "../navigation/AdminNavigation";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <div className="min-h-screen bg-muted/20">
      <header className="fixed inset-x-0 top-0 z-40 h-16 border-b bg-background/95 backdrop-blur">
        <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="md:hidden"
                  aria-label="باز کردن منوی مدیریت"
                >
                  <Menu className="size-5" aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="right"
                dir="rtl"
                closeLabel="بستن منوی مدیریت"
                className="w-[min(22rem,88vw)] overflow-y-auto p-0"
              >
                <SheetHeader className="border-b px-5 py-5 text-right">
                  <SheetTitle className="flex items-center gap-2">
                    <Shield className="size-5 text-primary" aria-hidden="true" />
                    پنل مدیریت
                  </SheetTitle>
                  <SheetDescription>
                    دسترسی سریع به بخش‌های مدیریتی فرتاک
                  </SheetDescription>
                </SheetHeader>
                <div className="p-4">
                  <AdminNavigation onNavigate={() => setMobileOpen(false)} />
                </div>
                <SheetClose asChild>
                  <Button variant="outline" className="mx-4 mb-5">
                    بستن منو
                  </Button>
                </SheetClose>
              </SheetContent>
            </Sheet>

            <div className="hidden items-center gap-2 font-bold text-primary md:flex">
              <Shield className="size-5" aria-hidden="true" />
              <span>پنل مدیریت</span>
            </div>
          </div>

          <Logo width="130px" />
          <Themetoggle />
        </div>
      </header>

      <aside className="fixed bottom-0 right-0 top-16 hidden w-64 overflow-y-auto border-l bg-background p-4 md:block">
        <AdminNavigation />
      </aside>

      <main className="pt-16 md:mr-64">
        <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
          {children}
        </div>
      </main>
    </div>
  );
}
