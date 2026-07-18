"use server";

import { getSession } from "@/data-layer/user/getSession";
import { calculateCartPricing, type CartPricing } from "@/lib/cartPricing";
import { db } from "@/utils/db";

export type CartPricingResult = {
  pricing: CartPricing;
  discountCodeValid: boolean;
  appliedDiscountCode?: string;
};

export async function getCartPricing(
  cartId: string,
  discountCode?: string,
  withTax = false,
): Promise<CartPricingResult> {
  const session = await getSession();
  if (!session) throw new Error("Unauthorized");

  const cartRows = await db.query<{
    course_id: string;
    price: string;
    signup_model: string | null;
  }>(
    `
    SELECT
      course.id::text AS course_id,
      course.price::text,
      ui.signup_model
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
  let manualDiscountPercent = 0;
  let discountCodeValid = normalizedCode.length === 0;

  if (normalizedCode) {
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

  return {
    pricing: calculateCartPricing({
      pricesTomans: cartRows.rows.map((row) => Number(row.price)),
      signupModel: cartRows.rows[0]?.signup_model ?? null,
      manualDiscountPercent,
      withTax,
    }),
    discountCodeValid,
    ...(discountCodeValid && normalizedCode
      ? { appliedDiscountCode: normalizedCode }
      : {}),
  };
}
