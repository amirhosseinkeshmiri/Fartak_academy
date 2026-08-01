"use server";

import { getSession } from "@/data-layer/user/getSession";
import { calculateCartPricing, type CartPricing } from "@/lib/cartPricing";
import { getInnovationFundEligibility } from "./getInnovationFundEligibility";
import { db } from "@/utils/db";

export type CartPricingResult = {
  pricing: CartPricing;
  discountCodeValid: boolean;
  appliedDiscountCode?: string;
  discountCodeMessage?: string;
};

export async function getCartPricing(
  cartId: string,
  discountCode?: string,
  withTax = false,
): Promise<CartPricingResult> {
  const session = await getSession();
  if (!session) throw new Error("Unauthorized");

  const innovationFundEligibility = await getInnovationFundEligibility(
    session.user_id,
  );

  const cartRows = await db.query<{
    course_id: string;
    price: string;
    signup_model: string | null;
    is_tavana: boolean;
  }>(
    `
    SELECT
      course.id::text AS course_id,
      course.price::text,
      ui.signup_model,
      EXISTS (
        SELECT 1
        FROM lms_courses lms_course
        WHERE lms_course.commerce_course_id = course.id
          AND lms_course.program_key = 'tavana'
      ) AS is_tavana
    FROM cart
    JOIN courses course
      ON course.id = ANY(COALESCE(cart.courses_id, ARRAY[]::uuid[]))
    LEFT JOIN users_info ui ON ui.user_id = cart.user_id
    WHERE cart.uuid = $1
      AND cart.user_id = $2
      AND cart.status = 'pending'
    `,
    [cartId, session.user_id],
  );

  if (cartRows.rows.length === 0) {
    throw new Error("Pending cart not found");
  }
  const normalizedCode = discountCode?.trim() ?? "";
  const innovationFundApplies =
    innovationFundEligibility.eligible &&
    cartRows.rows.some((row) => row.is_tavana);
  let manualDiscountPercent = 0;
  let discountCodeValid = normalizedCode.length === 0;

  if (normalizedCode && !innovationFundApplies) {
    const discount = await db.query<{ value: string }>(
      `
      SELECT value::text
      FROM discount
      WHERE name = $1
        AND (expires_at IS NULL OR expires_at > NOW())
        AND (max_uses IS NULL OR uses_count < max_uses)
      LIMIT 1
      `,
      [normalizedCode],
    );
    const value = Number(discount.rows[0]?.value);
    if (Number.isSafeInteger(value) && value >= 0 && value <= 100) {
      manualDiscountPercent = value;
      discountCodeValid = true;
    }
  }

  const pricing = calculateCartPricing({
    pricesTomans: cartRows.rows.map((row) => Number(row.price)),
    signupModel: cartRows.rows[0]?.signup_model ?? null,
    innovationFundEligible: innovationFundEligibility.eligible,
    tavanaCourseFlags: cartRows.rows.map((row) => row.is_tavana),
    manualDiscountPercent,
    withTax,
  });

  return {
    pricing,
    discountCodeValid:
      pricing.couponBlockedByAutomaticDiscount && normalizedCode
        ? false
        : discountCodeValid,
    ...(pricing.couponBlockedByAutomaticDiscount && normalizedCode
      ? {
          discountCodeMessage:
            "برای این ثبت‌نام، یارانه ۷۲ درصدی صندوق نوآوری و شکوفایی اعمال شده و امکان استفاده هم‌زمان از کد تخفیف وجود ندارد.",
        }
      : {}),
    ...(discountCodeValid && normalizedCode && !innovationFundApplies
      ? { appliedDiscountCode: normalizedCode }
      : {}),
  };
}
