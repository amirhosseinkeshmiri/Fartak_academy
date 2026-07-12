import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  BarChart3,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  CheckCircle2,
  FileText,
  Handshake,
  LineChart,
  Map,
  Network,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPublicToanaCourses } from "@/data-layer/lms/courses/getPublicToanaCourses";
import { LmsCourseImage } from "@/components/LmsCourseImage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "توانا | دوره تخصصی مقدماتی",
  description:
    "دوره تخصصی مقدماتی توانا برای توسعه کسب و کار، تامین مالی، ارزیابی و ورود حرفه ای به زیست بوم نوآوری.",
};

const HERO_FALLBACK_IMAGE = "/images/placeholder.svg";

const roadmap = [
  { title: "زیست بوم نوآوری", icon: Network },
  { title: "طراحی مدل کسب و کار", icon: BriefcaseBusiness },
  { title: "تدوین طرح کسب و کار", icon: FileText },
  { title: "تحقیقات بازار", icon: Target },
  { title: "ارزیابی مالی", icon: LineChart },
  { title: "روش های تامین مالی", icon: BarChart3 },
  { title: "قراردادها و حقوق", icon: Handshake },
  { title: "تاب آوری کسب و کار", icon: ShieldCheck },
];

const infoItems = [
  { label: "45 ساعت آموزش", icon: Timer },
  { label: "8 هفته مسیر آموزشی", icon: CalendarDays },
  { label: "15 جلسه کاربردی", icon: UsersRound },
  { label: "یادگیری پروژه محور", icon: Map },
  { label: "گواهینامه پایان دوره", icon: Award },
];

function formatPrice(price: string | number | null | undefined) {
  const numericPrice = Number(price ?? 0);
  if (!Number.isFinite(numericPrice) || numericPrice <= 0) return "رایگان";

  return `${new Intl.NumberFormat("fa-IR").format(numericPrice)} تومان`;
}

// Kept temporarily as a rollback reference while the new Tavana presentation is deployed.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function PreviousToanaPage() {
  const { course, syllabus } = await getPublicToanaCourses();
  const registerHref = course
    ? `/login?url=/dashboard/lms/${course.slug}`
    : "/login?url=/dashboard/lms";
  const heroImage = course?.image || HERO_FALLBACK_IMAGE;

  return (
    <main className="bg-background text-foreground">
      <section className="relative isolate min-h-[690px] overflow-hidden">
        <LmsCourseImage
          src={heroImage}
          alt={course?.title ?? "دوره توانا"}
          priority
          className="object-cover"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-black/60" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-background/95" />

        <div className="container relative z-10 mx-auto flex min-h-[640px] items-end px-4 pb-20 pt-32 text-right">
          <div className="max-w-4xl text-white">
            <div className="mb-5 inline-flex flex-row-reverse items-center gap-2 rounded-md border border-white/30 bg-white/10 px-4 py-2 text-sm backdrop-blur">
              <Sparkles className="h-4 w-4 text-[#FF9F1C]" />
              <span>توانا، مسیر حرفه ای ورود به زیست بوم نوآوری</span>
            </div>
            <h1 className="text-4xl font-bold leading-tight md:text-6xl">
              دوره تخصصی مقدماتی توانا
            </h1>
            <p className="mt-6 max-w-3xl text-lg leading-9 text-white/85">
              برنامه ای ساختارمند برای شناخت اکوسیستم نوآوری، توسعه کسب و کار،
              تامین مالی، ارزیابی پروژه و تصمیم سازی حرفه ای در مسیر رشد.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row-reverse">
              <Button
                asChild
                size="lg"
                className="bg-[#017FF0] px-7 text-white hover:bg-[#017FF0]/90"
              >
                <Link href={registerHref}>
                  ثبت نام دوره
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="secondary"
                className="px-7 text-[#017FF0]"
              >
                <Link href="/contact">مشاوره رایگان</Link>
              </Button>
            </div>
            <p className="mt-5 text-sm text-white/70">
              {course
                ? `دسترسی آموزشی پس از ثبت نام در داشبورد LMS فعال می شود. هزینه: ${formatPrice(course.price)}`
                : "دوره رسمی توانا هنوز در LMS منتشر نشده است."}
            </p>
          </div>
        </div>
      </section>

      <section className="relative z-20 -mt-14 px-4">
        <div className="container mx-auto rounded-md border bg-background shadow-lg">
          <div className="grid grid-cols-1 divide-y text-right md:grid-cols-5 md:divide-x md:divide-x-reverse md:divide-y-0">
            {infoItems.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex flex-row-reverse items-center gap-3 px-5 py-5"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-md bg-[#017FF0]/10 text-[#017FF0]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-semibold leading-7">
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="container mx-auto grid grid-cols-1 gap-10 px-4 py-20 text-right lg:grid-cols-[0.95fr_1.05fr]">
        <div>
          <p className="mb-3 text-sm font-semibold text-[#017FF0]">
            درباره توانا
          </p>
          <h2 className="text-3xl font-bold leading-tight md:text-4xl">
            چرا این برنامه طراحی شده است؟
          </h2>
        </div>
        <div className="space-y-5 text-base leading-9 text-muted-foreground">
          <p>
            توانا برای افرادی طراحی شده که می خواهند از نگاه پراکنده به کسب و
            کار، سرمایه گذاری و نوآوری عبور کنند و یک تصویر حرفه ای، قابل اجرا و
            قابل ارزیابی از مسیر رشد بسازند.
          </p>
          <p>
            این برنامه به شرکت کنندگان کمک می کند مسئله بازار را تحلیل کنند، مدل
            درآمدی را بسازند، منابع مالی را بشناسند، طرح کسب و کار را مستند کنند
            و ریسک های حقوقی و اجرایی را دقیق تر مدیریت کنند.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              "تصمیم سازی حرفه ای",
              "تحلیل مالی و بازار",
              "آمادگی برای سرمایه پذیری",
            ].map((item) => (
              <div
                key={item}
                className="flex flex-row-reverse items-center gap-2 rounded-md border px-4 py-3 text-sm font-medium text-foreground"
              >
                <CheckCircle2 className="h-4 w-4 text-[#FF9F1C]" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#017FF0]/5 py-20">
        <div className="container mx-auto px-4 text-right">
          <div className="mb-12 max-w-3xl">
            <p className="mb-3 text-sm font-semibold text-[#017FF0]">
              نقشه یادگیری
            </p>
            <h2 className="text-3xl font-bold md:text-4xl">
              مسیر آموزشی توانا
            </h2>
            <p className="mt-4 leading-8 text-muted-foreground">
              این مسیر به صورت مرحله ای طراحی شده تا از شناخت زیست بوم تا
              ارزیابی و تاب آوری کسب و کار، یک جریان یادگیری پیوسته شکل بگیرد.
            </p>
          </div>

          <div className="hidden md:block">
            <div className="relative mx-auto max-w-6xl py-12">
              <div className="absolute left-8 right-8 top-1/2 h-1 -translate-y-1/2 rounded-full bg-[#017FF0]/20" />
              <div className="relative grid grid-cols-4 gap-x-8 gap-y-16">
                {roadmap.map((step, index) => {
                  const Icon = step.icon;
                  const isLower = index % 2 === 1;
                  return (
                    <div
                      key={step.title}
                      className={`relative flex flex-col items-center text-center ${isLower ? "translate-y-12" : "-translate-y-8"}`}
                    >
                      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border-4 border-background bg-[#017FF0] text-white shadow-md">
                        <Icon className="h-6 w-6" />
                      </div>
                      <span className="text-xs font-semibold text-[#FF9F1C]">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <h3 className="mt-2 text-base font-bold leading-7">
                        {step.title}
                      </h3>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-0 md:hidden">
            {roadmap.map((step, index) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className="relative flex flex-row-reverse gap-4 pb-8"
                >
                  {index < roadmap.length - 1 && (
                    <div className="absolute right-6 top-12 h-full w-px bg-[#017FF0]/25" />
                  )}
                  <div className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#017FF0] text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="pt-2">
                    <span className="text-xs font-semibold text-[#FF9F1C]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h3 className="text-base font-bold">{step.title}</h3>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-20 text-right">
        <div className="mb-10 flex flex-col justify-between gap-5 md:flex-row-reverse md:items-end">
          <div>
            <p className="mb-3 text-sm font-semibold text-[#017FF0]">
              سرفصل های زنده LMS
            </p>
            <h2 className="text-3xl font-bold md:text-4xl">
              برنامه آموزشی از داخل LMS خوانده می شود
            </h2>
            <p className="mt-4 max-w-3xl leading-8 text-muted-foreground">
              هر فصل جدیدی که مدیر برای دوره توانا در LMS اضافه کند، به صورت
              خودکار در این بخش نمایش داده می شود.
            </p>
          </div>
          {course && (
            <Button
              asChild
              variant="outline"
              className="border-[#017FF0] text-[#017FF0] hover:bg-[#017FF0]"
            >
              <Link href={registerHref}>ورود به مسیر ثبت نام</Link>
            </Button>
          )}
        </div>

        {syllabus.length === 0 ? (
          <div className="rounded-md border border-dashed px-6 py-12 text-center">
            <BookOpen className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
            <h3 className="text-xl font-semibold">
              هنوز سرفصلی برای دوره توانا منتشر نشده است
            </h3>
            <p className="mt-2 leading-7 text-muted-foreground">
              پس از انتشار فصل ها در LMS، ساختار آموزشی این بخش به صورت خودکار
              تکمیل می شود.
            </p>
          </div>
        ) : (
          <div className="divide-y rounded-md border">
            {syllabus.map((chapter, index) => (
              <article
                key={chapter.id}
                className="grid grid-cols-1 gap-5 px-5 py-6 md:grid-cols-[88px_1fr_160px] md:items-center"
              >
                <div className="text-3xl font-bold text-[#017FF0]/70">
                  {String(index + 1).padStart(2, "0")}
                </div>
                <div>
                  <h3 className="text-xl font-bold">{chapter.title}</h3>
                  <p className="mt-2 leading-8 text-muted-foreground">
                    {chapter.description ||
                      "توضیح این فصل در LMS ثبت نشده است."}
                  </p>
                </div>
                <div className="flex w-fit flex-row-reverse items-center gap-2 rounded-md bg-[#FF9F1C]/10 px-4 py-2 text-sm font-semibold text-[#9A5A00]">
                  <BookOpen className="h-4 w-4" />
                  <span>{chapter.lesson_count} درس</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="bg-[#017FF0] py-16 text-white">
        <div className="container mx-auto flex flex-col items-start justify-between gap-6 px-4 text-right md:flex-row-reverse md:items-center">
          <div>
            <Building2 className="mb-4 h-9 w-9 text-[#FF9F1C]" />
            <h2 className="text-3xl font-bold">آماده شروع مسیر توانا هستید؟</h2>
            <p className="mt-3 max-w-2xl leading-8 text-white/80">
              ثبت نام از مسیر موجود انجام می شود و دسترسی آموزشی شما در داشبورد
              LMS فعال خواهد شد.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row-reverse">
            <Button
              asChild
              size="lg"
              variant="secondary"
              className="text-[#017FF0]"
            >
              <Link href={registerHref}>ثبت نام دوره</Link>
            </Button>
            <Button
              asChild
              size="lg"
              className="border border-white/40 bg-transparent text-white hover:bg-white/10"
            >
              <Link href="/contact">درخواست مشاوره</Link>
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}

export { default } from "@/features/toana/TavanaLandingPage";
