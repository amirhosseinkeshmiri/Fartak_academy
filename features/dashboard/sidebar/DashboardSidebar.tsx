import React from "react";
import SidebarItem from "./SidebarItem";
import { navbarItems } from "@/lib/navigation/dashboardNavbarItems";
import ExitButton from "./ExitButton";
import { getSession } from "@/data-layer/user/getSession";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Shield } from "lucide-react";

async function DashboardSidebar() {
  const session = await getSession();
  const isAdmin = session?.role === "admin";

  return (
    <div>
      <div className="border-l-2 dark:bg-slate-950 w-52 h-full hidden md:block fixed right-0 top-0 pt-22 px-5">
        <div className="flex flex-col gap-2">
          {navbarItems.map((Item, index) => (
            <SidebarItem item={Item} key={index} />
          ))}

          {isAdmin && (
            <Link href="/admin">
              <Button
                className="w-full h-12 flex justify-start gap-2 border-primary text-primary hover:bg-primary hover:text-primary-foreground"
                variant="outline"
              >
                <Shield className="w-4 h-4" />
                <span>پنل مدیریت</span>
              </Button>
            </Link>
          )}

          <ExitButton item={{ name: "خروج", icon: "door-open" }} />
        </div>
      </div>
    </div>
  );
}

export default DashboardSidebar;
