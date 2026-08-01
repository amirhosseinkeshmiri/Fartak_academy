import { redirect } from "next/navigation";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { db } from "@/utils/db";
import { getSession } from "@/data-layer/user/getSession";
import { getPublicToanaCourses } from "@/data-layer/lms/courses/getPublicToanaCourses";
import { TavanaCheckoutContinuation } from "@/features/toana/TavanaCheckoutContinuation";
import { isCanonicalUuid } from "@/lib/lmsCommunication";
import { decideCoursePurchaseAvailability } from "@/lib/coursePurchaseAvailability";

export const dynamic = "force-dynamic";

type EligibilityRow = {
  first_name: string | null;
  commerce_row_found: boolean;
  commerce_status: string | null;
  commerce_is_listed: boolean | null;
  trusted_tavana_link: boolean;
  lms_enrolled: boolean;
  commerce_enrolled: boolean;
};

function CheckoutUnavailable({
  message,
  allowRetry = true,
}: {
  message: string;
  allowRetry?: boolean;
}) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-4 text-center">
      <AlertTriangle className="size-12 text-amber-600" aria-hidden="true" />
      <h1 className="text-xl font-bold">ادامه ثبت‌نام امکان‌پذیر نیست</h1>
      <p className="text-sm leading-7 text-muted-foreground">{message}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {allowRetry && (
          <Button asChild>
            <Link href="/toana">بازگشت و تلاش دوباره</Link>
          </Button>
        )}
        <Button asChild variant="outline">
          <Link href="/dashboard/cart">مشاهده سبد خرید</Link>
        </Button>
      </div>
    </div>
  );
}

export default async function TavanaCheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ register?: string; attempt?: string }>;
}) {
  const { register, attempt } = await searchParams;
  const requestId = crypto.randomUUID();
  if (register !== "1" || !isCanonicalUuid(attempt)) {
    redirect("/toana");
  }

  const continuationUrl = `/dashboard/toana/checkout?register=1&attempt=${encodeURIComponent(attempt)}`;
  const session = await getSession();
  if (!session) {
    redirect(`/login?url=${encodeURIComponent(continuationUrl)}`);
  }

  const { course } = await getPublicToanaCourses();
  if (!course?.commerce_course_id) {
    console.error("tavana_checkout_unavailable", {
      reason: course ? "missing_commerce_link" : "published_tavana_not_found",
    });
    return (
      <CheckoutUnavailable message="دوره توانا در حال حاضر برای ثبت‌نام آماده نیست. لطفاً بعداً دوباره تلاش کنید." />
    );
  }

  const eligibility = await db.query<EligibilityRow>(
    `SELECT
       ui.first_name,
       commerce.id IS NOT NULL AS commerce_row_found,
       commerce.status AS commerce_status,
       commerce.is_listed AS commerce_is_listed,
       EXISTS (
         SELECT 1
         FROM lms_courses trusted_lms
         WHERE trusted_lms.id = $3
           AND trusted_lms.program_key = 'tavana'
           AND trusted_lms.status = 'published'
           AND trusted_lms.commerce_course_id = $2
       ) AS trusted_tavana_link,
       EXISTS (
         SELECT 1
           FROM lms_enrollments enrollment
          WHERE enrollment.user_id = $1
            AND enrollment.course_id = $3
       ) AS lms_enrolled,
       EXISTS (
         SELECT 1
           FROM enrollments enrollment
          WHERE enrollment.user_id = $1
            AND enrollment.course_id = $2
       ) AS commerce_enrolled
     FROM users user_account
     LEFT JOIN users_info ui ON ui.user_id = user_account.id
     LEFT JOIN courses commerce ON commerce.id = $2
     WHERE user_account.id = $1
     LIMIT 1`,
    [session.user_id, course.commerce_course_id, course.id],
  );
  const status = eligibility.rows[0];
  const commerceAvailability = decideCoursePurchaseAvailability(
    {
      commerceRowFound: status?.commerce_row_found ?? false,
      status: status?.commerce_status ?? null,
      isListed: status?.commerce_is_listed ?? null,
      trustedTavanaLink: status?.trusted_tavana_link ?? false,
    },
    "tavana_registration",
  );

  if (!status?.first_name) {
    redirect(
      `/dashboard/profile?course=${encodeURIComponent(continuationUrl)}`,
    );
  }

  if (status.lms_enrolled) {
    redirect(`/dashboard/lms/${course.slug}`);
  }

  if (status.commerce_enrolled) {
    console.error("tavana_checkout_enrollment_inconsistency", {
      userId: session.user_id,
      lmsCourseId: course.id,
      commerceCourseId: course.commerce_course_id,
    });
    return (
      <CheckoutUnavailable
        allowRetry={false}
        message="خرید قبلی شما ثبت شده، اما دسترسی آموزشی آماده نیست. لطفاً برای بررسی دسترسی با پشتیبانی تماس بگیرید."
      />
    );
  }

  if (!commerceAvailability.available) {
    console.error("tavana_checkout_unavailable", {
      requestId,
      reason: commerceAvailability.reason,
      lmsCourseId: course.id,
      commerceCourseId: course.commerce_course_id,
      commerceRowFound: status?.commerce_row_found ?? false,
      commerceStatus: status?.commerce_status ?? null,
      isListed: status?.commerce_is_listed ?? null,
      trustedTavanaLink: status?.trusted_tavana_link ?? false,
      purchaseContext: "tavana_registration",
      available: commerceAvailability.available,
    });
    return (
      <CheckoutUnavailable message="دوره توانا در حال حاضر قابل خرید نیست. لطفاً بعداً دوباره تلاش کنید." />
    );
  }

  return (
    <TavanaCheckoutContinuation
      attempt={attempt}
      commerceCourseId={course.commerce_course_id}
    />
  );
}
