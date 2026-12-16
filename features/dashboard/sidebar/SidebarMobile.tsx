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
import { Menu, Shield } from "lucide-react";
import React from "react";
import SidebarItem from "./SidebarItem";
import { navbarItems } from "@/lib/navigation/dashboardNavbarItems";
import ExitButton from "./ExitButton";
import { getSession } from "@/data-layer/user/getSession";
import Link from "next/link";

async function SidebarMobile() {
  const session = await getSession();
  const isAdmin = session?.role === "admin";

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="default" size="icon">
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle className="pt-8">فهرست</SheetTitle>
          <SheetDescription className="sr-only">
            از این فهرست به بخش‌های حساب کاربری، از جمله سبد خرید، بروید.
          </SheetDescription>
        </SheetHeader>
        <div className="py-4">
          <div className="flex flex-col space-y-4">
            <div className="flex flex-col px-5">
              <div className="flex flex-col gap-2">
                {navbarItems.map((Item, index) => (
                  <SheetClose asChild key={index}>
                    <SidebarItem item={Item} />
                  </SheetClose>
                ))}

                {isAdmin && (
                  <SheetClose asChild>
                    <Link href="/admin">
                      <Button
                        className="w-full h-12 flex justify-start gap-2 border-primary text-primary hover:bg-primary hover:text-primary-foreground"
                        variant="outline"
                      >
                        <Shield className="w-4 h-4" />
                        <span>پنل مدیریت</span>
                      </Button>
                    </Link>
                  </SheetClose>
                )}

                <SheetClose>
                  <ExitButton item={{ name: "خروج", icon: "door-open" }} />
                </SheetClose>
              </div>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export default SidebarMobile;
