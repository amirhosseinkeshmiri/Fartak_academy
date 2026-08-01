import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { tavanaSectionLinks } from "../features/toana/tavanaSectionNavigationModel.ts";

const landing = readFileSync("features/toana/TavanaLandingPage.tsx", "utf8");
const interactions = readFileSync(
  "features/toana/TavanaInteractiveSections.tsx",
  "utf8",
);
const registration = readFileSync(
  "features/toana/TavanaRegistrationButton.tsx",
  "utf8",
);
const checkoutContinuation = readFileSync(
  "features/toana/TavanaCheckoutContinuation.tsx",
  "utf8",
);
const checkoutPage = readFileSync(
  "app/(userDashboard)/dashboard/toana/checkout/page.tsx",
  "utf8",
);
const cartPage = readFileSync(
  "app/(userDashboard)/dashboard/cart/page.tsx",
  "utf8",
);
const mainLayout = readFileSync("app/(main)/layout.tsx", "utf8");
const tavanaPage = readFileSync("app/(main)/toana/page.tsx", "utf8");
const sectionNavigation = readFileSync(
  "features/toana/TavanaSectionNavigation.tsx",
  "utf8",
);
const tavanaCartRoute = readFileSync("app/api/cart/tavana/route.ts", "utf8");

test("Tavana landing includes the approved headline and program facts", () => {
  for (const copy of [
    "صندوق نوآوری و شکوفایی برگزار می‌نماید",
    'دوره <span className="text-[#FF9B28]">توانا</span>',
    "توانمندسازی کارشناسان ارزیاب صندوق‌های پژوهش و فناوری کشور",
    "گواهی پایان دوره",
    "آنلاین و آفلاین",
    "۸ هفته",
    "۴۸ ساعت",
    "۴۵ ساعت",
    "۲ ماه",
    "آموزش مقدماتی و پیشرفته",
    "۹۳ ساعت",
  ]) {
    assert.match(
      landing,
      new RegExp(copy.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    );
  }
  const hero = landing.slice(0, landing.indexOf('id="learning-path"'));
  assert.match(hero, /تا ۹۰ درصد حمایت ویژه صندوق‌ها و شرکت‌های دانش‌بنیان/);
  assert.doesNotMatch(
    landing,
    /با بهره‌مندی از یارانه آموزشی صندوق نوآوری و شکوفایی/,
  );
  assert.match(landing, /در مجموع ۹۳ ساعت آموزش را تشکیل می‌دهند/);
  assert.doesNotMatch(landing, /تخفیف صندوق|حمایت مالی صندوق|تضمینی|صددرصد/);
});

test("Tavana no longer declares public syllabus cards", () => {
  assert.doesNotMatch(landing, /const learningItems/);
  assert.doesNotMatch(landing, /<TavanaSyllabus/);
});

test("syllabus and FAQ work with pointer, tap, focus, and keyboard semantics", () => {
  assert.match(interactions, /onMouseEnter=/);
  assert.match(interactions, /onClick=/);
  assert.match(interactions, /onFocus=/);
  assert.match(interactions, /aria-expanded=\{isOpen\}/g);
  assert.match(interactions, /aria-controls=\{panelId\}/g);
  assert.match(interactions, /role="region"/g);
  assert.match(interactions, /motion-reduce:transition-none/g);
  assert.doesNotMatch(interactions, /<div[^>]+onClick=/);
});

test("Tavana FAQ begins with the approved support, audience, and consultation items", () => {
  const approvedItems = [
    {
      question: "چگونه از حمایت ۹۰ درصدی بهره‌مند شویم؟",
      answer:
        "برای استفاده از حمایت ۹۰ درصدی، وارد سامانه غزال به آدرس ghazal.inif.ir شوید و از بخش «آموزش و یادگیری شرکتی» درخواست خود را ثبت کنید.",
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
  ];

  let previousIndex = -1;
  for (const { question, answer } of approvedItems) {
    const questionIndex = landing.indexOf(`question: "${question}"`);
    assert.ok(
      questionIndex > previousIndex,
      `${question} must retain its order`,
    );
    assert.ok(landing.indexOf(`"${answer}"`, questionIndex) > questionIndex);
    assert.equal(landing.split(question).length - 1, 1);
    previousIndex = questionIndex;
  }

  for (const remainingQuestion of [
    "دوره به چه صورت برگزار می‌شود؟",
    "مدت دوره چقدر است؟",
    "منتورینگ در دوره چگونه انجام می‌شود؟",
    "آیا در پایان دوره گواهی ارائه می‌شود؟",
    "چگونه برای دوره ثبت‌نام کنیم؟",
  ]) {
    const questionIndex = landing.indexOf(`question: "${remainingQuestion}"`);
    assert.ok(
      questionIndex > previousIndex,
      `${remainingQuestion} must remain`,
    );
    previousIndex = questionIndex;
  }

  assert.match(landing, /id="faq"/);
  assert.match(landing, /href: "https:\/\/ghazal\.inif\.ir"/);
  assert.match(landing, /label: "ghazal\.inif\.ir"/);
  assert.match(interactions, /target="_blank"/);
  assert.match(interactions, /rel="noopener noreferrer"/);
});

test("database-driven Tavana syllabus is absent from the public page", () => {
  assert.doesNotMatch(
    landing,
    /TavanaSyllabus|learningItems|publishedChapters/,
  );
  assert.doesNotMatch(landing, /آنچه در توانا می‌آموزید|id="syllabus"/);
  assert.doesNotMatch(landing, /const \{ course, syllabus \}/);
});

test("Tavana anchors and public shell destinations remain stable", () => {
  for (const id of [
    "intro",
    "learning-path",
    "why-tavana",
    "registration",
    "faq",
    "contact",
  ]) {
    assert.equal(
      landing.match(new RegExp(`id="${id}"`, "g"))?.length,
      1,
      `#${id} must exist exactly once`,
    );
  }
  assert.match(landing, /href="\/contact"/);
  assert.match(
    registration,
    /\/dashboard\/toana\/checkout\?register=1&attempt=/,
  );
  assert.match(registration, /ثبت‌نام دوره مقدماتی/);
});

test("Tavana hero omits the embedded overlay and quick-fact cards", () => {
  assert.doesNotMatch(landing, /quickFacts/);
  assert.doesNotMatch(landing, /aria-label="اطلاعات سریع دوره"/);
  assert.doesNotMatch(landing, /absolute -bottom-5 right-5/);
  assert.doesNotMatch(landing, /تحلیل، ارزیابی و تصمیم‌سازی/);
  assert.match(landing, /src="\/images\/tavana\/tavana-hero\.png"/);
  assert.match(landing, /مشاهده شرایط ثبت‌نام/);
  assert.match(registration, /ثبت‌نام دوره مقدماتی/);
  assert.match(landing, /دریافت مشاوره/);
});

test("Tavana section navigation renders once between shared header and hero", () => {
  assert.equal(
    `${tavanaPage}\n${landing}`.match(/<TavanaSectionNavigation \/>/g)?.length,
    1,
  );
  assert.ok(
    tavanaPage.indexOf("<TavanaSectionNavigation />") <
      tavanaPage.indexOf("<TavanaLandingPage />"),
  );
  assert.doesNotMatch(landing, /TavanaSectionNavigation/);
  assert.doesNotMatch(tavanaPage, /<MainHeader|<Footer/);
  assert.doesNotMatch(landing, /<main[\s>]/);
  assert.match(
    mainLayout,
    /<MainHeader \/>[\s\S]*<main[^>]*>\{children\}<\/main>[\s\S]*<Footer \/>/,
  );
  assert.deepEqual(tavanaSectionLinks, [
    ["معرفی دوره", "#why-tavana"],
    ["مسیر آموزشی", "#learning-path"],
    ["سؤالات متداول", "#faq"],
    ["ثبت‌نام", "#registration"],
    ["ارتباط با ما", "#contact"],
  ]);
  assert.doesNotMatch(sectionNavigation, /className="hidden/);
  assert.match(sectionNavigation, /overflow-x-auto/);
  assert.match(sectionNavigation, /dir="rtl"/);
  assert.match(sectionNavigation, /border-b/);
  assert.doesNotMatch(sectionNavigation, /border-t/);
  assert.match(tavanaPage, /className="pt-20"/);
  assert.doesNotMatch(
    sectionNavigation,
    /sticky|top-\[73px\]|usePathname|return null/,
  );
  assert.doesNotMatch(
    sectionNavigation,
    /#curriculum|#mentoring|#syllabus|سرفصل‌ها|تجربه همراهی/,
  );

  for (const [, target] of tavanaSectionLinks) {
    const id = target.slice(1);
    assert.equal(
      landing.match(new RegExp(`id=["']${id}["']`, "g"))?.length,
      1,
      `${target} must identify exactly one landing-page section`,
    );
  }
});

test("Tavana learning path keeps valid list structure and responsive columns", () => {
  const learningPath = landing.slice(
    landing.indexOf('id="learning-path"'),
    landing.indexOf('id="why-tavana"'),
  );
  const orderedList = learningPath.slice(
    learningPath.indexOf("<ol"),
    learningPath.indexOf("</ol>"),
  );
  assert.doesNotMatch(orderedList, /<ol[^>]*>\s*<div/);
  assert.match(orderedList, /lg:grid-cols-2 xl:grid-cols-4/);
  for (const fact of [
    "آموزش مقدماتی و پیشرفته",
    "کارورزی و منتورینگ",
    "نحوه برگزاری",
    "طول دوره",
  ]) {
    assert.match(orderedList, new RegExp(fact));
  }
  assert.equal(orderedList.match(/<li/g)?.length, 1);
  assert.doesNotMatch(orderedList, /\bstep\s*:|\{step\}|index \+ 1/);
  assert.doesNotMatch(orderedList, /مرحله|\bSTEP\b|\bStep\b/);
  for (const [title, icon] of [
    ["آموزش مقدماتی و پیشرفته", "BookOpenCheck"],
    ["کارورزی و منتورینگ", "UsersRound"],
    ["نحوه برگزاری", "Laptop"],
    ["طول دوره", "Clock3"],
  ]) {
    assert.match(
      orderedList,
      new RegExp(`title: "${title}"[\\s\\S]*?icon: ${icon}`),
    );
  }
  assert.match(orderedList, /<Icon aria-hidden="true"/);
});

test("hero registration is informational while final registration remains active", () => {
  const hero = landing.slice(
    landing.indexOf('id="intro"'),
    landing.indexOf('id="learning-path"'),
  );
  const finalRegistration = landing.slice(
    landing.indexOf('id="registration"'),
    landing.indexOf('id="faq"'),
  );
  assert.match(hero, /href="#registration"/);
  assert.match(hero, /مشاهده شرایط ثبت‌نام/);
  assert.doesNotMatch(
    hero,
    /<RegistrationButton|displayedPrice|هزینه ثبت‌نام|تومان/,
  );
  assert.match(
    hero,
    /text-base font-bold leading-8 text-\[#FFD59A\] sm:text-lg/,
  );
  assert.match(finalRegistration, /<RegistrationButton/);
  assert.match(finalRegistration, /displayedPrice/);
  assert.match(finalRegistration, /هزینه ثبت‌نام:/);
});

test("why Tavana uses a large heading and unboxed semantic benefits", () => {
  const whyTavana = landing.slice(
    landing.indexOf('id="why-tavana"'),
    landing.indexOf('id="registration"'),
  );
  assert.match(
    whyTavana,
    /text-4xl font-extrabold[\s\S]*sm:text-5xl lg:text-6xl/,
  );
  assert.match(whyTavana, /<ul[\s\S]*benefits\.map[\s\S]*<li/);
  assert.match(
    whyTavana,
    /container mx-auto px-5 sm:px-8 lg:px-12[\s\S]*<div className="w-full">/,
  );
  assert.doesNotMatch(whyTavana, /lg:grid-cols-\[0\.9fr_1\.1fr\]/);
  assert.ok(
    whyTavana.indexOf("دوره جامع «توانا»") < whyTavana.indexOf("benefits.map"),
  );
  assert.match(
    whyTavana,
    /<ul className="mt-12 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">/,
  );
  assert.doesNotMatch(whyTavana, /<article|rounded-3xl border|shadow/);
  for (const benefit of [
    "مسیر آموزشی یکپارچه",
    "آموزش کاربردی و تخصصی",
    "منتور اختصاصی",
    "تمرکز بر چالش‌های واقعی ارزیابی",
  ]) {
    assert.match(landing, new RegExp(benefit));
  }
});

test("final registration removes secondary copy while preserving pricing and actions", () => {
  const finalRegistration = landing.slice(
    landing.indexOf('id="registration"'),
    landing.indexOf('id="faq"'),
  );
  assert.doesNotMatch(finalRegistration, /آغاز مسیر تخصصی ارزیابی/);
  assert.doesNotMatch(finalRegistration, /ثبت‌نام از مسیر فعلی فرتاک/);
  assert.match(finalRegistration, /برای حضور در دوره توانا آماده‌اید؟/);
  assert.match(finalRegistration, /<RegistrationButton/);
  assert.match(finalRegistration, /href="\/contact"/);
  assert.match(finalRegistration, /هزینه ثبت‌نام:/);
  assert.match(finalRegistration, /یارانه صندوق نوآوری و شکوفایی: ۷۲٪/);
  assert.match(finalRegistration, /مبلغ قابل پرداخت:/);
});

test("Tavana checkout preserves authentication and profile continuation", () => {
  assert.match(
    checkoutPage,
    /redirect\(`\/login\?url=\$\{encodeURIComponent\(continuationUrl\)\}`\)/,
  );
  assert.match(
    checkoutPage,
    /`\/dashboard\/profile\?course=\$\{encodeURIComponent\(continuationUrl\)\}`/,
  );
  assert.match(checkoutPage, /register !== "1"/);
  assert.match(checkoutPage, /isCanonicalUuid\(attempt\)/);
  assert.doesNotMatch(checkoutPage, /redirect\((?:register|attempt)\)/);
});

test("Tavana checkout validates enrollment and commerce linkage server-side", () => {
  assert.match(checkoutPage, /getPublicToanaCourses\(\)/);
  assert.match(checkoutPage, /course\?\.commerce_course_id/);
  assert.match(checkoutPage, /FROM lms_enrollments enrollment/);
  assert.match(checkoutPage, /FROM enrollments enrollment/);
  assert.match(checkoutPage, /commerce\.status AS commerce_status/);
  assert.match(checkoutPage, /trusted_lms\.program_key = 'tavana'/);
  assert.match(checkoutPage, /trusted_lms\.commerce_course_id = \$2/);
  assert.match(checkoutPage, /"tavana_registration"/);
  assert.doesNotMatch(checkoutPage, /commerce\.is_listed = TRUE/);
  assert.match(
    checkoutPage,
    /redirect\(`\/dashboard\/lms\/\$\{course\.slug\}`\)/,
  );
  assert.match(checkoutPage, /tavana_checkout_enrollment_inconsistency/);
  assert.doesNotMatch(
    checkoutPage,
    /INSERT INTO (?:cart|enrollments|lms_enrollments)/,
  );
});

test("Tavana checkout consumes one explicit attempt before existing APIs", () => {
  assert.match(registration, /crypto\.randomUUID\(\)/);
  assert.match(
    registration,
    /sessionStorage\.setItem\(`tavana-checkout-attempt:/,
  );
  assert.match(checkoutContinuation, /started\.current/);
  assert.match(
    checkoutContinuation,
    /sessionStorage\.removeItem\(attemptKey\)[\s\S]+fetch\("\/api\/cart\/tavana"/,
  );
  assert.match(checkoutContinuation, /getCart\(\)/);
  assert.match(checkoutContinuation, /SendPayment\(tavanaCart\.uuid\)/);
  assert.match(checkoutContinuation, /tavanaCart\.courses\.length !== 1/);
  assert.doesNotMatch(checkoutContinuation, /price|redirectUrl|https?:\/\//);
  assert.equal(cartPage.match(/SendPayment\(/g)?.length, 1);
  assert.match(
    cartPage,
    /const handleCheckout = async[\s\S]+SendPayment\(cart\[0\]\.uuid, discountCode, withTax\)/,
  );
});

test("empty-cart Tavana continuation uses a server-derived dedicated add route", () => {
  assert.match(checkoutContinuation, /if \(!tavanaCart\)/);
  assert.match(checkoutContinuation, /fetch\("\/api\/cart\/tavana"/);
  assert.doesNotMatch(
    checkoutContinuation,
    /JSON\.stringify\(\{\s*(?:isTavana|purchaseContext)/,
  );
  assert.match(tavanaCartRoute, /FROM lms_courses lms/);
  assert.match(tavanaCartRoute, /lms\.program_key = 'tavana'/);
  assert.match(tavanaCartRoute, /commerce\.status = 'active'/);
  assert.doesNotMatch(
    tavanaCartRoute,
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
  );
});

test("Tavana rejection diagnostics expose safe availability facts", () => {
  for (const field of [
    "requestId",
    "lmsCourseId",
    "commerceCourseId",
    "commerceRowFound",
    "commerceStatus",
    "isListed",
    "trustedTavanaLink",
    "purchaseContext",
    "available",
  ]) {
    assert.match(checkoutPage, new RegExp(field));
  }
  assert.doesNotMatch(checkoutPage, /innovation_fund_answer|national_code|OTP/);
});

test("Tavana payment failure safely returns to the ordinary cart", () => {
  assert.match(
    checkoutContinuation,
    /window\.location\.replace\("\/dashboard\/cart\?checkout=toana-error"\)/,
  );
  assert.match(cartPage, /checkout === "toana-error"/);
  assert.match(cartPage, /شروع خودکار پرداخت انجام نشد/);
});

test("Tavana continuation leaves unrelated payment client files unchanged", () => {
  const changed = new Set(
    execFileSync("git", ["diff", "--name-only", "HEAD"], {
      encoding: "utf8",
    })
      .trim()
      .split("\n")
      .filter(Boolean),
  );
  for (const frozen of [
    "data-layer/payment/SendPayment.ts",
    "lib/paymentReceipt.ts",
  ]) {
    assert.equal(changed.has(frozen), false, `${frozen} must remain unchanged`);
  }
});

test("Tavana contact content is reused and no unsupported price is hardcoded", () => {
  assert.match(landing, /09050948319/);
  assert.match(
    landing,
    /پارک فناوری پردیس، کوچه دانش ۴، ساختمان فناوران، طبقه ۲/,
  );
  assert.match(landing, /formatPrice/);
  assert.doesNotMatch(landing, /قیمت.*[۰-۹0-9]{4,}/);
  assert.doesNotMatch(landing, /mailto:/);
});

test("Tavana links that open new tabs remain safely related", () => {
  const unsafe = landing.match(
    /target="_blank"(?![^>]*rel="noopener noreferrer")/g,
  );
  assert.equal(unsafe, null);
});

test("assignment work does not touch frozen Tavana or commerce files", () => {
  const changed = execFileSync("git", ["diff", "--name-only", "HEAD"], {
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .filter(Boolean);
  const frozen = new Set([
    "app/(main)/toana/page.tsx",
    "app/(userDashboard)/dashboard/cart/page.tsx",
    "app/(userDashboard)/dashboard/toana/checkout/page.tsx",
    "features/toana/TavanaCheckoutContinuation.tsx",
    "features/toana/TavanaInteractiveSections.tsx",
    "features/toana/TavanaLandingPage.tsx",
    "features/toana/TavanaRegistrationButton.tsx",
  ]);
  const layoutOnlyExceptions = new Set([
    "app/(main)/layout.tsx",
    "app/(main)/toana/page.tsx",
    "features/toana/TavanaInteractiveSections.tsx",
    "features/toana/TavanaLandingPage.tsx",
    "features/toana/TavanaSectionNavigation.tsx",
    "features/toana/TavanaCheckoutContinuation.tsx",
    "app/(userDashboard)/dashboard/toana/checkout/page.tsx",
  ]);

  for (const file of changed) {
    if (layoutOnlyExceptions.has(file)) continue;
    assert.equal(
      frozen.has(file),
      false,
      `${file} is frozen during assignment lifecycle work`,
    );
  }
});
