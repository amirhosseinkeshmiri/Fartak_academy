import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowDown,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  GraduationCap,
  Lightbulb,
  MessageCircle,
  Presentation,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPublicToanaCourses } from "@/data-layer/lms/courses/getPublicToanaCourses";
import { TavanaRegistrationButton } from "./TavanaRegistrationButton";

const programFacts = [
  { label: "مدت آموزش", value: "۴۵ ساعت", icon: Clock3 },
  { label: "طول برنامه", value: "۸ هفته", icon: CalendarDays },
  { label: "شیوه یادگیری", value: "کارگاه های عملی", icon: Presentation },
  { label: "دستاورد", value: "گواهینامه پایان دوره", icon: Award },
];

const audiences = [
  "مدیران و بنیان گذاران کسب و کار",
  "کارشناسان توسعه و سرمایه گذاری",
  "فعالان مراکز رشد و زیست بوم نوآوری",
];

function formatPrice(price: string | number | null | undefined) {
  const numericPrice = Number(price ?? 0);
  if (!Number.isFinite(numericPrice) || numericPrice <= 0) return "رایگان";
  return `${new Intl.NumberFormat("fa-IR").format(numericPrice)} تومان`;
}

function RegistrationButton({
  commerceCourseId,
  className,
}: {
  commerceCourseId: string | null;
  className: string;
}) {
  return (
    <Suspense
      fallback={
        <Button size="lg" disabled className={className}>
          در حال آماده سازی
        </Button>
      }
    >
      <TavanaRegistrationButton
        commerceCourseId={commerceCourseId}
        className={className}
      />
    </Suspense>
  );
}

export default async function TavanaLandingPage() {
  const { course, syllabus } = await getPublicToanaCourses();
  const commerceCourseId = course?.commerce_course_id ?? null;
  const displayedPrice = course?.commerce_price ?? course?.price;

  return (
    <main
      dir="rtl"
      className="overflow-hidden bg-white text-slate-950 dark:bg-slate-950 dark:text-white"
    >
      <section className="relative isolate h-[78vh] min-h-[650px] max-h-[820px] overflow-hidden bg-[#017FF0]">
        <Image
          src="/images/tavana/tavana-hero.png"
          alt="برنامه آموزشی و توسعه کسب و کار توانا"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-[#013f78]/55 lg:bg-transparent" />
        <div className="absolute inset-y-0 right-0 hidden w-[58%] bg-[#075ca8]/90 lg:block" />
        <div className="container relative z-10 mx-auto flex h-full items-center px-5 pt-20 sm:px-8 lg:px-12">
          <div className="max-w-2xl text-right text-white">
            <div className="mb-6 flex items-center gap-3 text-sm font-semibold text-white/85">
              <span className="h-px w-10 bg-[#FF9417]" />
              برنامه تخصصی توسعه در زیست بوم نوآوری
            </div>
            <h1 className="text-4xl font-extrabold leading-[1.35] sm:text-5xl lg:text-6xl">
              توانمند برای ساختن،
              <br />
              آماده برای رشد
            </h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-white/85 sm:text-lg sm:leading-9">
              توانا یک مسیر منسجم و کاربردی برای افرادی است که می خواهند کسب و
              کار را حرفه ای تر تحلیل کنند، منابع رشد را بشناسند و برای تصمیم
              های بزرگ آماده شوند.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <RegistrationButton
                commerceCourseId={commerceCourseId}
                className="h-12 bg-[#FF9417] px-7 text-white hover:bg-[#e87d00]"
              />
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 border-white/60 bg-white/10 px-7 text-white hover:bg-white hover:text-[#017FF0]"
              >
                <Link href="/contact">
                  <MessageCircle />
                  مشاوره رایگان
                </Link>
              </Button>
            </div>
            <p className="mt-5 text-sm text-white/70">
              {course
                ? `هزینه ثبت نام: ${formatPrice(displayedPrice)}`
                : "اطلاعات ثبت نام برنامه در حال تکمیل است."}
            </p>
          </div>
        </div>
        <ArrowDown className="absolute bottom-5 left-1/2 z-10 h-6 w-6 -translate-x-1/2 animate-bounce text-white/75" />
      </section>

      <section className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="container mx-auto grid grid-cols-2 px-5 sm:px-8 lg:grid-cols-4 lg:px-12">
          {programFacts.map(({ label, value, icon: Icon }, index) => (
            <div
              key={label}
              className={`flex min-h-32 items-center gap-4 py-6 ${index > 0 ? "lg:border-r lg:border-slate-200 lg:pr-7 dark:lg:border-slate-800" : ""}`}
            >
              <Icon className="h-7 w-7 shrink-0 text-[#017FF0]" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {label}
                </p>
                <p className="mt-1 font-bold">{value}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="container mx-auto grid gap-12 px-5 py-24 sm:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:px-12">
        <div>
          <p className="text-sm font-bold text-[#017FF0]">چرا توانا؟</p>
          <h2 className="mt-4 text-3xl font-extrabold leading-[1.5] sm:text-4xl">
            از دانش پراکنده تا یک نقشه قابل اجرا
          </h2>
        </div>
        <div className="space-y-8 text-base leading-9 text-slate-600 dark:text-slate-300">
          <p>
            این برنامه مفاهیم کسب و کار، بازار، مالی، حقوق و تامین سرمایه را در
            یک مسیر پیوسته کنار هم قرار می دهد؛ مسیری که از شناخت مسئله آغاز می
            شود و به تصمیم سازی و آمادگی برای رشد می رسد.
          </p>
          <div className="border-r-4 border-[#FF9417] pr-6">
            <p className="font-bold text-slate-900 dark:text-white">
              مناسب برای
            </p>
            <div className="mt-4 space-y-3">
              {audiences.map((audience) => (
                <div key={audience} className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#017FF0]" />
                  <span>{audience}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#eef7ff] py-24 dark:bg-slate-900">
        <div className="container mx-auto px-5 sm:px-8 lg:px-12">
          <div className="max-w-3xl">
            <p className="text-sm font-bold text-[#017FF0]">نقشه یادگیری</p>
            <h2 className="mt-4 text-3xl font-extrabold sm:text-4xl">
              مسیر شما در برنامه توانا
            </h2>
            <p className="mt-5 leading-8 text-slate-600 dark:text-slate-300">
              این مسیر مستقیما از فصل های منتشرشده در LMS ساخته می شود و همواره
              با برنامه آموزشی به روز می ماند.
            </p>
          </div>
          {syllabus.length === 0 ? (
            <div className="mt-14 border-y border-dashed border-[#017FF0]/35 py-12 text-center">
              <Lightbulb className="mx-auto h-10 w-10 text-[#017FF0]" />
              <h3 className="mt-4 text-xl font-bold">
                نقشه آموزشی در حال تکمیل است
              </h3>
              <p className="mt-2 text-slate-600 dark:text-slate-300">
                فصل های منتشرشده به صورت خودکار در این مسیر نمایش داده خواهند
                شد.
              </p>
            </div>
          ) : (
            <>
              <div className="relative mt-16 hidden lg:block">
                <div className="absolute left-8 right-8 top-8 h-1 bg-[#017FF0]/20" />
                <div className="relative flex gap-8 overflow-x-auto pb-6">
                  {syllabus.map((chapter, index) => (
                    <div
                      key={chapter.id}
                      className="min-w-52 flex-1 text-center"
                    >
                      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-8 border-[#eef7ff] bg-[#017FF0] text-lg font-extrabold text-white dark:border-slate-900">
                        {new Intl.NumberFormat("fa-IR", {
                          minimumIntegerDigits: 2,
                        }).format(index + 1)}
                      </div>
                      <h3 className="mt-5 text-base font-bold leading-7">
                        {chapter.title}
                      </h3>
                      <p className="mt-2 text-sm text-slate-500">
                        {chapter.lesson_count} درس
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="relative mt-12 lg:hidden">
                {syllabus.map((chapter, index) => (
                  <div key={chapter.id} className="relative flex gap-5 pb-10">
                    {index < syllabus.length - 1 && (
                      <div className="absolute right-6 top-12 h-full w-px bg-[#017FF0]/30" />
                    )}
                    <div className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#017FF0] font-bold text-white">
                      {new Intl.NumberFormat("fa-IR").format(index + 1)}
                    </div>
                    <div className="pt-2">
                      <h3 className="font-bold">{chapter.title}</h3>
                      <p className="mt-1 text-sm text-slate-500">
                        {chapter.lesson_count} درس
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      <section className="container mx-auto px-5 py-24 sm:px-8 lg:px-12">
        <div className="grid gap-12 lg:grid-cols-[0.75fr_1.25fr]">
          <div>
            <p className="text-sm font-bold text-[#017FF0]">سرفصل های دوره</p>
            <h2 className="mt-4 text-3xl font-extrabold leading-[1.5] sm:text-4xl">
              برنامه ای زنده، متصل به LMS
            </h2>
            <p className="mt-5 leading-8 text-slate-600 dark:text-slate-300">
              شرح فصل ها و تعداد درس ها مستقیما از ساختار رسمی دوره خوانده می
              شود.
            </p>
          </div>
          <div className="border-t border-slate-200 dark:border-slate-800">
            {syllabus.length === 0 ? (
              <div className="border-b border-slate-200 py-12 text-center dark:border-slate-800">
                <BookOpen className="mx-auto h-9 w-9 text-slate-400" />
                <p className="mt-4 font-bold">هنوز سرفصلی منتشر نشده است</p>
              </div>
            ) : (
              syllabus.map((chapter, index) => (
                <article
                  key={chapter.id}
                  className="grid gap-4 border-b border-slate-200 py-7 dark:border-slate-800 sm:grid-cols-[70px_1fr_auto] sm:items-start"
                >
                  <span className="text-2xl font-extrabold text-[#017FF0]/55">
                    {new Intl.NumberFormat("fa-IR", {
                      minimumIntegerDigits: 2,
                    }).format(index + 1)}
                  </span>
                  <div>
                    <h3 className="text-lg font-bold">{chapter.title}</h3>
                    <p className="mt-2 leading-8 text-slate-600 dark:text-slate-300">
                      {chapter.description ||
                        "توضیحات این فصل به زودی در LMS تکمیل می شود."}
                    </p>
                  </div>
                  <span className="flex items-center gap-2 whitespace-nowrap text-sm font-semibold text-[#b86600]">
                    <BookOpen className="h-4 w-4" />
                    {chapter.lesson_count} درس
                  </span>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-[#017FF0] py-20 text-white">
        <div className="absolute inset-y-0 left-0 w-1/3 bg-[#FF9417]" />
        <div className="container relative mx-auto flex flex-col items-start justify-between gap-10 px-5 sm:px-8 lg:flex-row lg:items-center lg:px-12">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3 text-white/75">
              <GraduationCap />
              <span className="text-sm font-bold">شروع یک مسیر حرفه ای</span>
            </div>
            <h2 className="mt-4 text-3xl font-extrabold leading-[1.5] sm:text-4xl">
              برای قدم بعدی آماده اید؟
            </h2>
            <p className="mt-4 leading-8 text-white/80">
              ثبت نام از مسیر امن و فعلی فرتاک انجام می شود و پس از پرداخت موفق،
              دسترسی LMS شما به صورت خودکار فعال خواهد شد.
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <RegistrationButton
              commerceCourseId={commerceCourseId}
              className="h-12 bg-white px-7 text-[#017FF0] hover:bg-slate-100"
            />
            <Button
              asChild
              size="lg"
              className="h-12 border border-white/60 bg-transparent px-7 text-white hover:bg-white/10"
            >
              <Link href="/contact">
                <UsersRound />
                مشاوره رایگان
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}
