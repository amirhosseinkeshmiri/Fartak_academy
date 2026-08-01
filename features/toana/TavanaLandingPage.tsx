import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowLeft,
  BookOpenCheck,
  Clock3,
  Laptop,
  MapPin,
  MessageCircle,
  Phone,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPublicToanaCourses } from "@/data-layer/lms/courses/getPublicToanaCourses";
import { TavanaRegistrationButton } from "./TavanaRegistrationButton";
import { TavanaFaq, type TavanaFaqItem } from "./TavanaInteractiveSections";
import { getSession } from "@/data-layer/user/getSession";
import { getInnovationFundEligibility } from "@/data-layer/cart/getInnovationFundEligibility";
import { calculateInnovationFundQuote } from "@/lib/cartPricing";

const faqItems: TavanaFaqItem[] = [
  {
    question: "چگونه از حمایت ۹۰ درصدی بهره‌مند شویم؟",
    answer:
      "برای استفاده از حمایت ۹۰ درصدی، وارد سامانه غزال به آدرس ghazal.inif.ir شوید و از بخش «آموزش و یادگیری شرکتی» درخواست خود را ثبت کنید.",
    externalLink: {
      href: "https://ghazal.inif.ir",
      label: "ghazal.inif.ir",
    },
  },
  {
    question: "دوره «توانا» برای چه افرادی مناسب است؟",
    answer:
      "این دوره برای کارشناسان و مدیران ارزیابی صندوق‌های پژوهش و فناوری و همچنین مدیران و کارشناسان شرکت‌های دانش‌بنیان طراحی شده است که می‌خواهند ارزیابی کسب‌وکارهای فناورانه را منسجم‌تر و حرفه‌ای‌تر انجام دهند.",
  },
  {
    question: "چگونه مشاوره دریافت کنیم؟",
    answer:
      "برای دریافت مشاوره می‌توانید با شماره همراه ۰۹۰۵۰۹۴۸۳۱۹ یا شماره‌های ثابت ۰۲۱-۷۶۲۵۰۰۳۰ و ۰۲۱-۷۶۲۵۰۰۳۱، داخلی ۵ تماس بگیرید.",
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
      "از دکمه «مشاهده شرایط ثبت‌نام» در ابتدای صفحه به بخش ثبت‌نام بروید. ثبت‌نام نهایی از مسیر فعلی و امن فرتاک انجام می‌شود.",
  },
];

const benefits = [
  {
    title: "مسیر آموزشی یکپارچه",
    description: "موضوعات ضروری ارزیابی در یک برنامه منسجم و مرحله‌به‌مرحله.",
  },
  {
    title: "آموزش کاربردی و تخصصی",
    description: "پیوند دانش تخصصی با ابزارها و موقعیت‌های واقعی ارزیابی.",
  },
  {
    title: "منتور اختصاصی",
    description: "همراهی برای رفع اشکال و پاسخ به پرسش‌های تخصصی دوره.",
  },
  {
    title: "تمرکز بر چالش‌های واقعی ارزیابی",
    description: "نگاه تحلیلی به مسائل کسب‌وکار، بازار، مالی، ریسک و حقوق.",
  },
] as const;

function formatPrice(price: string | number | null | undefined) {
  const numericPrice = Number(price ?? 0);
  if (!Number.isFinite(numericPrice) || numericPrice <= 0) return null;
  return `${new Intl.NumberFormat("fa-IR").format(numericPrice)} تومان`;
}

function RegistrationButton({
  available,
  className,
}: {
  available: boolean;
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
      <TavanaRegistrationButton available={available} className={className} />
    </Suspense>
  );
}

export default async function TavanaLandingPage() {
  const { course } = await getPublicToanaCourses();
  const commerceCourseId = course?.commerce_course_id ?? null;
  const displayedPrice = formatPrice(course?.commerce_price ?? course?.price);
  const originalPrice = Number(course?.commerce_price ?? course?.price ?? 0);
  let innovationFundQuote = calculateInnovationFundQuote(
    Number.isSafeInteger(originalPrice) && originalPrice >= 0
      ? originalPrice
      : 0,
    false,
  );
  const session = await getSession();
  if (session && commerceCourseId) {
    try {
      const eligibility = await getInnovationFundEligibility(session.user_id);
      innovationFundQuote = calculateInnovationFundQuote(
        innovationFundQuote.originalAmount,
        eligibility.eligible,
      );
    } catch (error) {
      console.error("innovation_fund_eligibility_failed", {
        userId: session.user_id,
        stage: "tavana_registration_display",
        databaseCode:
          typeof error === "object" && error !== null && "code" in error
            ? String(error.code)
            : undefined,
      });
    }
  }

  return (
    <>
      <div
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
                در ارزیابی کسب‌وکارهای فناورانه، از تحلیل بازار و مدل کسب‌وکار
                تا امکان‌سنجی مالی و تصمیم‌گیری کارشناسی.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Button
                  asChild
                  size="lg"
                  className="min-h-12 bg-[#FF9417] px-7 text-base font-bold text-white shadow-lg shadow-orange-950/15 hover:bg-[#e9840b]"
                >
                  <Link href="#registration">مشاهده شرایط ثبت‌نام</Link>
                </Button>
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
              <p className="mt-5 text-base font-bold leading-8 text-[#FFD59A] sm:text-lg">
                تا ۹۰ درصد حمایت ویژه صندوق‌ها و شرکت‌های دانش‌بنیان
              </p>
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
            </div>
          </div>
        </section>

        <section
          id="learning-path"
          className="scroll-mt-36 bg-slate-50 py-20 dark:bg-slate-900/60 sm:py-24"
        >
          <div className="container mx-auto px-5 sm:px-8 lg:px-12">
            <div className="relative">
              <div
                aria-hidden="true"
                className="absolute left-[16%] right-[16%] top-12 hidden h-px bg-[#017FF0]/25 lg:block"
              />
              <ol className="relative grid gap-5 lg:grid-cols-2 xl:grid-cols-4">
                {[
                  {
                    title: "آموزش مقدماتی و پیشرفته",
                    value: "۹۳ ساعت",
                    icon: BookOpenCheck,
                  },
                  {
                    title: "کارورزی و منتورینگ",
                    value: "۲ ماه",
                    icon: UsersRound,
                  },
                  {
                    title: "نحوه برگزاری",
                    value: "آنلاین + آفلاین",
                    icon: Laptop,
                  },
                  {
                    title: "طول دوره",
                    value: "هشت هفته",
                    icon: Clock3,
                  },
                ].map(({ title, value, icon: Icon }) => (
                  <li
                    key={title}
                    className="relative rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#017FF0] text-white shadow-lg shadow-blue-500/20">
                      <Icon aria-hidden="true" className="h-7 w-7" />
                    </div>
                    <h3 className="mt-5 text-xl font-extrabold">{title}</h3>
                    <p className="mt-3 text-2xl font-extrabold text-[#d76d00]">
                      {value}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
        <section id="why-tavana" className="scroll-mt-36 py-20 sm:py-24">
          <div className="container mx-auto px-5 sm:px-8 lg:px-12">
            <div className="w-full">
              <h2 className="text-4xl font-extrabold leading-[1.4] text-[#017FF0] sm:text-5xl lg:text-6xl">
                چرا توانا؟
              </h2>
              <p className="mt-4 text-xl font-extrabold leading-[1.7] sm:text-2xl">
                یک مسیر منسجم برای ارزیابی حرفه‌ای
              </p>
              <div className="mt-7 space-y-5 text-base leading-9 text-slate-600 dark:text-slate-300">
                <p>
                  دوره جامع «توانا» ویژه کارشناسان و مدیران ارزیابی صندوق‌های
                  پژوهش و فناوری طراحی شده است. در این دوره، دانش تخصصی،
                  مهارت‌های کاربردی و ابزارهای نرم‌افزاری موردنیاز برای ارزیابی
                  حرفه‌ای کسب‌وکارهای فناورانه، در مسیری هدفمند و منسجم ارائه
                  می‌شود.
                </p>
                <p>
                  مزیت اصلی «توانا»، جامعیت آموزش‌ها و همراهی منتور اختصاصی برای
                  هر شرکت‌کننده است. به‌جای حضور در دوره‌های متعدد و پراکنده،
                  تمام موضوعات ضروری ــ از شناخت مدل کسب‌وکار و تحلیل بازار تا
                  امکان‌سنجی مالی و اقتصادی، ارزیابی تسهیلات، تحلیل ریسک،
                  روش‌های تأمین مالی و اصول حقوقی قراردادها ــ در یک برنامه
                  آموزشی یکپارچه پوشش داده می‌شود.
                </p>
                <p>
                  همچنین منتور اختصاصی در طول دوره، برای رفع اشکال، پاسخ به
                  پرسش‌های تخصصی و ارائه راهنمایی‌های کاربردی درباره چالش‌های
                  واقعی ارزیابی، همراه شرکت‌کننده خواهد بود.
                </p>
              </div>
            </div>

            <ul className="mt-12 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {benefits.map(({ title, description }) => (
                <li key={title} className="relative pr-5">
                  <span
                    aria-hidden="true"
                    className="absolute right-0 top-2 size-2 rounded-full bg-[#FF9417]"
                  />
                  <h3 className="text-lg font-extrabold">{title}</h3>
                  <p className="mt-2 leading-8 text-slate-600 dark:text-slate-300">
                    {description}
                  </p>
                </li>
              ))}
            </ul>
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
                <h2 className="text-3xl font-extrabold leading-[1.5] sm:text-4xl">
                  برای حضور در دوره توانا آماده‌اید؟
                </h2>
                <p className="mt-6 text-sm font-semibold text-white">
                  تا ۹۰ درصد حمایت ویژه صندوق‌ها و شرکت‌های دانش‌بنیان
                </p>
                {displayedPrice && innovationFundQuote.discountSource && (
                  <div className="mt-3 space-y-1 text-sm">
                    <p className="text-white/70 line-through">
                      هزینه اصلی: {displayedPrice}
                    </p>
                    <p className="font-bold text-[#FFD59A]">
                      یارانه صندوق نوآوری و شکوفایی: ۷۲٪
                    </p>
                    <p className="font-bold text-white">
                      مبلغ قابل پرداخت:{" "}
                      {formatPrice(innovationFundQuote.payableAmount)}
                    </p>
                    <p className="text-white/80">
                      شما ۲۸٪ هزینه اصلی دوره را می‌پردازید.
                    </p>
                  </div>
                )}
                {displayedPrice && !innovationFundQuote.discountSource && (
                  <p className="mt-2 text-sm text-white/75">
                    هزینه ثبت‌نام: {displayedPrice}
                  </p>
                )}
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <RegistrationButton
                  available={Boolean(commerceCourseId)}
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
                <p className="text-sm font-bold text-[#017FF0]">
                  همراه شما هستیم
                </p>
                <h2 className="mt-3 text-3xl font-extrabold sm:text-4xl">
                  راه‌های ارتباطی
                </h2>
                <p className="mt-4 max-w-2xl leading-8 text-slate-600 dark:text-slate-300">
                  برای دریافت راهنمایی درباره دوره، از اطلاعات رسمی ارتباط با
                  فرتاک استفاده کنید.
                </p>
              </div>
              <Button
                asChild
                size="lg"
                className="bg-[#017FF0] hover:bg-[#006dcc]"
              >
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
      </div>
    </>
  );
}
