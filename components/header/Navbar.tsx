"use client";

import {
  NavigationMenu,
  NavigationMenuList,
} from "@/components/ui/navigation-menu";

import {
  House,
  BookOpen,
  Pencil,
  Phone,
  Menu,
  GraduationCap,
} from "lucide-react";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import NavItem from "./NavItem";
import LoginButtonRender from "./LoginButtonRender";
import { getSession } from "@/data-layer/user/getSession";
import { useEffect, useMemo, useState } from "react";

const navbarItems = [
  { name: "صفحه اصلی", href: "/", icon: "house" },
  { name: "دوره‌ها", href: "/courses", icon: "book-open" },
  { name: "توانا", href: "/toana", icon: "graduation-cap", lms: true },
  { name: "بلاگ", href: "/blog", icon: "pencil" },
  { name: "ارتباط با ما", href: "/contact", icon: "phone" },
] as const;

const iconsMap = {
  house: House,
  "book-open": BookOpen,
  "graduation-cap": GraduationCap,
  pencil: Pencil,
  phone: Phone,
};

function Navbar() {
  const [hasLmsAccess, setHasLmsAccess] = useState(false);
  const lmsFeatureEnabled = process.env.NEXT_PUBLIC_LMS_ENABLED !== "false";

  useEffect(() => {
    getSession().then((session) => setHasLmsAccess(!!session));
  }, []);

  const visibleNavbarItems = useMemo(
    () =>
      navbarItems.filter(
        (item) => !("lms" in item) || lmsFeatureEnabled || hasLmsAccess,
      ),
    [hasLmsAccess, lmsFeatureEnabled],
  );

  return (
    <>
      <div className="hidden xl:flex">
        <NavigationMenu>
          <NavigationMenuList className="flex flex-row-reverse gap-4">
            {visibleNavbarItems.map((item, index) => {
              return <NavItem key={index} item={item} />;
            })}
          </NavigationMenuList>
        </NavigationMenu>
      </div>

      <div className="xl:hidden">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon">
              <Menu className="w-6 h-6" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="bg-background">
            <SheetHeader>
              <SheetTitle className="mt-10">فهرست</SheetTitle>
            </SheetHeader>
            <div className="flex flex-col -mt-10 gap-6">
              <div className=""></div>
              {visibleNavbarItems.map((item, index) => {
                const IconComponent = iconsMap[item.icon];
                return (
                  <SheetClose asChild key={index}>
                    <Link
                      href={item.href}
                      className="flex flex-row mr-5 items-center gap-3 text-lg hover:text-primary transition"
                    >
                      <IconComponent className="!w-5 !h-5" />
                      {item.name}
                    </Link>
                  </SheetClose>
                );
              })}
            </div>
            <LoginButtonRender />
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}

export default Navbar;
