import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowLeft,
  Award,
  BookOpenCheck,
  CalendarDays,
  CheckCircle2,
  FileCheck2,
  GraduationCap,
  MapPin,
  MessageCircle,
  Network,
  Phone,
  Presentation,
  UserRoundCheck,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPublicToanaCourses } from "@/data-layer/lms/courses/getPublicToanaCourses";
import { TavanaRegistrationButton } from "./TavanaRegistrationButton";
import {
  TavanaFaq,
  TavanaSyllabus,
  type TavanaFaqItem,
  type TavanaLearningItem,
} from "./TavanaInteractiveSections";

const quickFacts = [
  {
    label: "دستاورد دوره",
    value: "گواهی پایان دوره",
    icon: Award,
  },
  {
    label: "نوع برگزاری",
    value: "آنلاین و آفلاین",
    icon: Presentation,
  },
  {
    label: "طول دوره",
    value: "۸ هفته",
    icon: CalendarDays,
  },
] as const;

const learningItems: TavanaLearningItem[] = [
  {
    title: "آشنایی با مدل‌های کسب‌وکار",
    description:
      "شناخت اجزای اصلی مدل کسب‌وکار و بررسی ارتباط میان ارزش پیشنهادی، مشتری، منابع و جریان درآمد.",
    icon: "briefcase",
  },
  {
    title: "تدوین طرح کسب‌وکار",
    description:
      "آشنایی با ساختار یک طرح کسب‌وکار منسجم و شیوه ارائه اطلاعات کلیدی برای تحلیل و تصمیم‌گیری.",
    icon: "file-check",
  },
  {
    title: "آشنایی با صندوق‌های پژوهش و فناوری",
    description:
      "مروری بر جایگاه صندوق‌ها در زیست‌بوم نوآوری و نقش آن‌ها در ارزیابی و پشتیبانی از کسب‌وکارهای فناورانه.",
    icon: "landmark",
  },
  {
    title: "آشنایی با ارزیابی تسهیلات",
    description:
      "شناخت مؤلفه‌های اصلی بررسی درخواست تسهیلات و تحلیل منسجم اطلاعات متقاضی.",
    icon: "book-check",
  },
  {
    title: "روش‌های تأمین مالی",
    description:
      "آشنایی با گزینه‌های متداول تأمین مالی و تناسب هر روش با مرحله رشد و نیاز کسب‌وکار.",
    icon: "handshake",
  },
  {
    title: "مطالعات بازار",
    description:
      "بررسی اندازه و ساختار بازار، مشتریان، رقبا و شواهد موردنیاز برای ارزیابی فرصت کسب‌وکار.",
    icon: "target",
  },
  {
    title: "امکان‌سنجی مالی و اقتصادی با استفاده از Excel",
    description:
      "آشنایی کاربردی با سامان‌دهی داده‌ها و تحلیل مفروضات مالی و اقتصادی برای ارزیابی طرح‌ها.",
    icon: "chart",
  },
  {
    title: "اصول حقوقی قراردادها و شرکت‌ها",
    description:
      "شناخت ملاحظات پایه حقوقی شرکت‌ها و قراردادها که در فرایند ارزیابی حرفه‌ای اهمیت دارند.",
    icon: "scale",
  },
  {
    title: "تاب‌آوری کسب‌وکار در شرایط بحران",
    description:
      "بررسی عوامل اثرگذار بر پایداری کسب‌وکار و توان سازگاری آن در مواجهه با عدم‌قطعیت و بحران.",
    icon: "network",
  },
];

const faqItems: TavanaFaqItem[] = [
  {
    question: "دوره توانا برای چه افرادی مناسب است؟",
    answer:
      "این دوره برای کارشناسان و مدیران ارزیابی صندوق‌های پژوهش و فناوری طراحی شده است که می‌خواهند ارزیابی کسب‌وکارهای فناورانه را منسجم‌تر و حرفه‌ای‌تر انجام دهند.",
  },
  {
    question: "دوره به چه صورت برگزار می‌شود؟",
    answer:
      "محتوای دوره به‌صورت آنلاین و آفلاین ارائه می‌شود تا شرکت‌کنندگان بتوانند در یک مسیر آموزشی ساختاریافته پیش بروند.",
  },
  {
    question: "مدت دوره چقدر است؟",
    answer:
      "مسیر اصلی دوره ۸ هفته است. آموزش مقدماتی ۴۸ ساعت و آموزش پیشرفته ۴۵ ساعت زمان دارد؛ این دو بخش در مجموع ۹۳ ساعت آموزش را تشکیل می‌دهند.",
  },
  {
    question: "منتورینگ در دوره چگونه انجام می‌شود؟",
    answer:
      "پس از بخش‌های آموزشی، شرکت‌کنندگان در یک دوره ۲ ماهه کارورزی و منتورینگ همراهی می‌شوند تا پرسش‌ها و چالش‌های واقعی ارزیابی را با راهنمایی منتور پیگیری کنند.",
  },
  {
    question: "آیا در پایان دوره گواهی ارائه می‌شود؟",
    answer: "بله، برای این برنامه گواهی پایان دوره در نظر گرفته شده است.",
  },
  {
    question: "چگونه برای دوره ثبت‌نام کنیم؟",
    answer:
      "از دکمه «ثبت‌نام دوره مقدماتی» در همین صفحه استفاده کنید. ثبت‌نام از مسیر فعلی و امن فرتاک انجام می‌شود.",
  },
  {
    question: "چگونه مشاوره دریافت کنیم؟",
    answer:
      "با انتخاب گزینه «دریافت مشاوره» به صفحه ارتباط با ما هدایت می‌شوید و می‌توانید از مسیرهای رسمی موجود با فرتاک در تماس باشید.",
  },
];

const benefits = [
  {
    title: "مسیر آموزشی یکپارچه",
    description: "موضوعات ضروری ارزیابی در یک برنامه منسجم و مرحله‌به‌مرحله.",
    icon: Network,
  },
  {
    title: "آموزش کاربردی و تخصصی",
    description: "پیوند دانش تخصصی با ابزارها و موقعیت‌های واقعی ارزیابی.",
    icon: GraduationCap,
  },
  {
    title: "منتور اختصاصی",
    description: "همراهی برای رفع اشکال و پاسخ به پرسش‌های تخصصی دوره.",
    icon: UserRoundCheck,
  },
  {
    title: "تمرکز بر چالش‌های واقعی ارزیابی",
    description: "نگاه تحلیلی به مسائل کسب‌وکار، بازار، مالی، ریسک و حقوق.",
    icon: CheckCircle2,
  },
] as const;

function formatPrice(price: string | number | null | undefined) {
  const numericPrice = Number(price ?? 0);
  if (!Number.isFinite(numericPrice) || numericPrice <= 0) return null;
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
          در حال آماده‌سازی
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
  const displayedPrice = formatPrice(
    course?.commerce_price ?? course?.price,
  );

  return (
    <main
      dir="rtl"
      className="overflow-x-clip bg-white text-slate-950 dark:bg-slate-950 dark:text-white"
    >
      <section
        id="intro"
        className="relative isolate min-h-[760px] overflow-hidden bg-[#0165bd] pt-24 text-white sm:min-h-[720px] lg:min-h-[760px]"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,rgba(255,148,23,0.22),transparent_28%),linear-gradient(135deg,#004e94_0%,#017FF0_58%,#005cac_100%)]" />
        <div
          aria-hidden="true"
          className="absolute -left-24 top-28 h-72 w-72 rounded-full border border-white/15"
        />
        <div
          aria-hidden="true"
          className="absolute -right-20 bottom-10 h-80 w-80 rounded-full bg-white/5"
        />

        <div className="container relative mx-auto grid min-h-[660px] items-center gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:px-12">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-3 text-sm font-semibold text-white sm:text-base">
              <span className="h-px w-9 bg-[#FF9417]" aria-hidden="true" />
              صندوق نوآوری و شکوفایی برگزار می‌نماید
            </p>
            <h1 className="mt-6 text-5xl font-extrabold leading-[1.3] sm:text-6xl lg:text-7xl">
              دوره <span className="text-[#FF9B28]">توانا</span>
            </h1>
            <p className="mt-5 max-w-3xl text-xl font-semibold leading-9 text-white sm:text-2xl sm:leading-10 xl:whitespace-nowrap xl:text-xl">
              توانمندسازی کارشناسان ارزیاب صندوق‌های پژوهش و فناوری کشور
            </p>
            <p className="mt-6 max-w-2xl text-base leading-8 text-white/78 sm:text-lg">
              یک برنامه حرفه‌ای و یکپارچه برای توسعه دانش و مهارت‌های موردنیاز
              در ارزیابی کسب‌وکارهای فناورانه، از تحلیل بازار و مدل کسب‌وکار تا
              امکان‌سنجی مالی و تصمیم‌گیری کارشناسی.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <RegistrationButton
                commerceCourseId={commerceCourseId}
                className="min-h-12 bg-[#FF9417] px-7 text-base font-bold text-white shadow-lg shadow-orange-950/15 hover:bg-[#e9840b]"
              />
              <Button
                asChild
                size="lg"
                variant="outline"
                className="min-h-12 border-white/60 bg-white/8 px-7 text-base text-white hover:bg-white hover:text-[#0165bd]"
              >
                <Link href="/contact">
                  <MessageCircle aria-hidden="true" />
                  مشاوره
                </Link>
              </Button>
            </div>
            <p className="mt-5 text-sm leading-7 text-white/72">
              با بهره‌مندی از یارانه آموزشی صندوق نوآوری و شکوفایی
            </p>
            {displayedPrice && (
              <p className="mt-1 text-sm font-semibold text-white">
                هزینه ثبت‌نام: {displayedPrice}
              </p>
            )}
          </div>

          <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
            <div className="relative aspect-[1.12/1] overflow-hidden rounded-[2rem] border border-white/25 bg-white/12 p-3 shadow-2xl shadow-blue-950/30">
              <Image
                src="/images/tavana/tavana-hero.png"
                alt="تصویری از تحلیل حرفه‌ای کسب‌وکار و فرایند ارزیابی"
                fill
                priority
                sizes="(max-width: 1024px) 90vw, 45vw"
                className="object-cover"
              />
            </div>
            <div className="absolute -bottom-5 right-5 flex items-center gap-3 rounded-2xl border border-white/30 bg-white px-4 py-3 text-slate-900 shadow-xl sm:right-8">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#017FF0]/10 text-[#017FF0]">
                <FileCheck2 aria-hidden="true" className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500">مسیر حرفه‌ای</p>
                <p className="text-sm font-bold">تحلیل، ارزیابی و تصمیم‌سازی</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        aria-label="اطلاعات سریع دوره"
        className="relative z-10 -mt-1 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950 lg:-mt-12 lg:bg-transparent lg:dark:bg-transparent"
      >
        <div className="container mx-auto grid gap-3 px-5 py-6 sm:grid-cols-3 sm:px-8 lg:px-12 lg:py-0">
          {quickFacts.map(({ label, value, icon: Icon }) => (
            <article
              key={label}
              className="flex min-h-28 items-center gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#017FF0]/10 text-[#017FF0]">
                <Icon aria-hidden="true" className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {label}
                </p>
                <p className="mt-1 font-bold">{value}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <nav
        aria-label="دسترسی سریع به بخش‌های دوره"
        className="sticky top-[73px] z-20 hidden border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95 lg:block"
      >
        <ul className="container mx-auto flex items-center justify-center gap-8 px-12 py-4 text-sm font-semibold">
          {[
            ["معرفی دوره", "#why-tavana"],
            ["مسیر آموزشی", "#learning-path"],
            ["سرفصل‌ها", "#syllabus"],
            ["سؤالات متداول", "#faq"],
            ["ثبت‌نام", "#registration"],
            ["ارتباط با ما", "#contact"],
          ].map(([label, href]) => (
            <li key={href}>
              <Link
                href={href}
                className="rounded-md text-slate-600 transition-colors hover:text-[#017FF0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#017FF0] focus-visible:ring-offset-4 dark:text-slate-300"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <section
        id="learning-path"
        className="scroll-mt-36 bg-slate-50 py-20 dark:bg-slate-900/60 sm:py-24"
      >
        <div className="container mx-auto px-5 sm:px-8 lg:px-12">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-bold text-[#017FF0]">ساختار برنامه</p>
            <h2 className="mt-3 text-3xl font-extrabold leading-[1.5] sm:text-4xl">
              مسیر کامل آموزش تا تجربه عملی
            </h2>
            <p className="mt-4 leading-8 text-slate-600 dark:text-slate-300">
              سه مرحله به‌هم‌پیوسته که آموزش تخصصی را به تمرین و همراهی منتور
              متصل می‌کند.
            </p>
          </div>

          <ol className="relative mt-14 grid gap-5 lg:grid-cols-3">
            <div
              aria-hidden="true"
              className="absolute left-[16%] right-[16%] top-12 hidden h-px bg-[#017FF0]/25 lg:block"
            />
            {[
              {
                step: "مرحله اول",
                title: "آموزش مقدماتی",
                value: "۴۸ ساعت",
                icon: BookOpenCheck,
              },
              {
                step: "مرحله دوم",
                title: "آموزش پیشرفته",
                value: "۴۵ ساعت",
                icon: GraduationCap,
              },
              {
                step: "مرحله سوم",
                title: "کارورزی و منتورینگ",
                value: "۲ ماه",
                icon: UsersRound,
              },
            ].map(({ step, title, value, icon: Icon }, index) => (
              <li
                key={title}
                className="relative rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-950"
              >
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#017FF0] text-white shadow-lg shadow-blue-500/20">
                  <Icon aria-hidden="true" className="h-7 w-7" />
                </div>
                <p className="mt-5 text-xs font-bold text-[#017FF0]">
                  {step} · {new Intl.NumberFormat("fa-IR").format(index + 1)}
                </p>
                <h3 className="mt-2 text-xl font-extrabold">{title}</h3>
                <p className="mt-3 text-2xl font-extrabold text-[#d76d00]">
                  {value}
                </p>
              </li>
            ))}
          </ol>

          <div className="mx-auto mt-6 flex max-w-2xl flex-col items-center justify-between gap-4 rounded-2xl border border-[#017FF0]/20 bg-[#017FF0]/6 px-6 py-5 text-center sm:flex-row sm:text-right">
            <div>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                مجموع بخش‌های مقدماتی و پیشرفته
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#017FF0]">
                ۹۳ ساعت آموزش مقدماتی و پیشرفته
              </p>
            </div>
            <p className="max-w-56 text-xs leading-6 text-slate-500 dark:text-slate-400">
              دوره ۲ ماهه کارورزی و منتورینگ، مرحله‌ای جدا از مجموع ۹۳ ساعت
              آموزش است.
            </p>
          </div>
        </div>
      </section>

      <section
        id="why-tavana"
        className="scroll-mt-36 py-20 sm:py-24"
      >
        <div className="container mx-auto grid gap-12 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:px-12">
          <div>
            <p className="text-sm font-bold text-[#017FF0]">چرا توانا؟</p>
            <h2 className="mt-3 text-3xl font-extrabold leading-[1.5] sm:text-4xl">
              یک مسیر منسجم برای ارزیابی حرفه‌ای
            </h2>
            <div className="mt-7 space-y-5 text-base leading-9 text-slate-600 dark:text-slate-300">
              <p>
                دوره جامع «توانا» ویژه کارشناسان و مدیران ارزیابی صندوق‌های
                پژوهش و فناوری طراحی شده است. در این دوره، دانش تخصصی، مهارت‌های
                کاربردی و ابزارهای نرم‌افزاری موردنیاز برای ارزیابی حرفه‌ای
                کسب‌وکارهای فناورانه، در مسیری هدفمند و منسجم ارائه می‌شود.
              </p>
              <p>
                مزیت اصلی «توانا»، جامعیت آموزش‌ها و همراهی منتور اختصاصی برای
                هر شرکت‌کننده است. به‌جای حضور در دوره‌های متعدد و پراکنده، تمام
                موضوعات ضروری ــ از شناخت مدل کسب‌وکار و تحلیل بازار تا
                امکان‌سنجی مالی و اقتصادی، ارزیابی تسهیلات، تحلیل ریسک، روش‌های
                تأمین مالی و اصول حقوقی قراردادها ــ در یک برنامه آموزشی
                یکپارچه پوشش داده می‌شود.
              </p>
              <p>
                همچنین منتور اختصاصی در طول دوره، برای رفع اشکال، پاسخ به
                پرسش‌های تخصصی و ارائه راهنمایی‌های کاربردی درباره چالش‌های
                واقعی ارزیابی، همراه شرکت‌کننده خواهد بود.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {benefits.map(({ title, description, icon: Icon }) => (
              <article
                key={title}
                className="rounded-3xl border border-slate-200 p-6 transition-colors hover:border-[#017FF0]/45 dark:border-slate-800"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FF9417]/12 text-[#c96500]">
                  <Icon aria-hidden="true" className="h-6 w-6" />
                </div>
                <h3 className="mt-5 text-lg font-extrabold">{title}</h3>
                <p className="mt-3 leading-8 text-slate-600 dark:text-slate-300">
                  {description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        id="syllabus"
        className="scroll-mt-36 bg-[#eef7ff] py-20 dark:bg-slate-900 sm:py-24"
      >
        <div className="container mx-auto px-5 sm:px-8 lg:px-12">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-bold text-[#017FF0]">محتوای آموزشی</p>
            <h2 className="mt-3 text-3xl font-extrabold leading-[1.5] sm:text-4xl">
              آنچه در توانا می‌آموزید
            </h2>
            <p className="mt-4 leading-8 text-slate-600 dark:text-slate-300">
              هر یک از عناوین شامل سرفصل‌های اختصاصی است که با قرار دادن نشانگر
              ماوس یا انتخاب عنوان، جزئیات آن نمایش داده می‌شود.
            </p>
          </div>
          <TavanaSyllabus
            items={learningItems}
            publishedChapters={syllabus.map((chapter) => ({
              id: String(chapter.id),
              title: String(chapter.title),
              description:
                typeof chapter.description === "string"
                  ? chapter.description
                  : null,
              lessonCount: Number(chapter.lesson_count),
            }))}
          />
        </div>
      </section>

      <section
        id="registration"
        className="scroll-mt-36 px-5 py-20 sm:px-8 sm:py-24"
      >
        <div className="container relative mx-auto overflow-hidden rounded-[2rem] bg-[#0168c3] px-6 py-12 text-white sm:px-10 lg:px-14">
          <div
            aria-hidden="true"
            className="absolute -left-16 -top-16 h-52 w-52 rounded-full border-[38px] border-white/7"
          />
          <div className="relative flex flex-col items-start justify-between gap-9 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <p className="flex items-center gap-2 text-sm font-bold text-white/75">
                <GraduationCap aria-hidden="true" className="h-5 w-5" />
                آغاز مسیر تخصصی ارزیابی
              </p>
              <h2 className="mt-4 text-3xl font-extrabold leading-[1.5] sm:text-4xl">
                برای حضور در دوره توانا آماده‌اید؟
              </h2>
              <p className="mt-4 max-w-xl leading-8 text-white/80">
                ثبت‌نام از مسیر فعلی فرتاک انجام می‌شود. برای انتخاب آگاهانه‌تر
                نیز می‌توانید پیش از ثبت‌نام، درخواست مشاوره ثبت کنید.
              </p>
              <p className="mt-4 text-sm font-semibold text-white">
                با بهره‌مندی از یارانه آموزشی صندوق نوآوری و شکوفایی
              </p>
              {displayedPrice && (
                <p className="mt-2 text-sm text-white/75">
                  هزینه ثبت‌نام: {displayedPrice}
                </p>
              )}
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <RegistrationButton
                commerceCourseId={commerceCourseId}
                className="min-h-12 bg-[#FF9417] px-7 font-bold text-white hover:bg-[#e9840b]"
              />
              <Button
                asChild
                size="lg"
                variant="outline"
                className="min-h-12 border-white/55 bg-transparent px-7 text-white hover:bg-white hover:text-[#0168c3]"
              >
                <Link href="/contact">
                  <MessageCircle aria-hidden="true" />
                  دریافت مشاوره
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section id="faq" className="scroll-mt-36 py-20 sm:py-24">
        <div className="container mx-auto grid gap-12 px-5 sm:px-8 lg:grid-cols-[0.7fr_1.3fr] lg:px-12">
          <div>
            <p className="text-sm font-bold text-[#017FF0]">پاسخ‌های کوتاه</p>
            <h2 className="mt-3 text-3xl font-extrabold leading-[1.5] sm:text-4xl">
              سؤالات متداول
            </h2>
            <p className="mt-4 leading-8 text-slate-600 dark:text-slate-300">
              اگر پاسخ پرسش شما در این بخش نیست، از مسیر رسمی مشاوره با ما در
              ارتباط باشید.
            </p>
            <Button
              asChild
              variant="outline"
              className="mt-6 border-[#017FF0]/35 text-[#017FF0]"
            >
              <Link href="/contact">طرح پرسش برای مشاور</Link>
            </Button>
          </div>
          <TavanaFaq items={faqItems} />
        </div>
      </section>

      <section
        id="contact"
        className="scroll-mt-36 border-t border-slate-200 bg-slate-50 py-20 dark:border-slate-800 dark:bg-slate-900/60"
      >
        <div className="container mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p className="text-sm font-bold text-[#017FF0]">همراه شما هستیم</p>
              <h2 className="mt-3 text-3xl font-extrabold sm:text-4xl">
                راه‌های ارتباطی
              </h2>
              <p className="mt-4 max-w-2xl leading-8 text-slate-600 dark:text-slate-300">
                برای دریافت راهنمایی درباره دوره، از اطلاعات رسمی ارتباط با
                فرتاک استفاده کنید.
              </p>
            </div>
            <Button asChild size="lg" className="bg-[#017FF0] hover:bg-[#006dcc]">
              <Link href="/contact">
                مشاهده همه راه‌های ارتباطی
                <ArrowLeft aria-hidden="true" />
              </Link>
            </Button>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-2">
            <a
              href="tel:09050948319"
              className="flex min-h-28 items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-[#017FF0]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#017FF0] dark:border-slate-800 dark:bg-slate-950"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#017FF0]/10 text-[#017FF0]">
                <Phone aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs text-slate-500">تلفن</p>
                <p dir="ltr" className="mt-1 font-bold">
                  ۰۹۰۵ ۰۹۴ ۸۳۱۹
                </p>
              </div>
            </a>
            <div className="flex min-h-28 items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FF9417]/12 text-[#c96500]">
                <MapPin aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs text-slate-500">نشانی</p>
                <p className="mt-1 font-bold leading-7">
                  پارک فناوری پردیس، کوچه دانش ۴، ساختمان فناوران، طبقه ۲
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
