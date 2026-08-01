import type { Metadata } from "next";
import TavanaLandingPage from "@/features/toana/TavanaLandingPage";
import { TavanaSectionNavigation } from "@/features/toana/TavanaSectionNavigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "دوره توانا | فرتاک آکادمی",
  description:
    "توانمندسازی کارشناسان ارزیاب صندوق‌های پژوهش و فناوری کشور در یک مسیر تخصصی، کاربردی و همراه با منتورینگ.",
};

export default function TavanaPage() {
  return (
    <div className="pt-20">
      <TavanaSectionNavigation />
      <TavanaLandingPage />
    </div>
  );
}
