import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  calculateCartPricing,
  calculateInnovationFundQuote,
  registrationTypeDiscount,
} from "../lib/cartPricing.ts";
import {
  evaluateInnovationFundProfile,
  INNOVATION_FUND_SIGNUP_MODEL,
} from "../lib/signupModels.ts";

test("growth-center registrations receive 80 percent", () => {
  assert.deepEqual(registrationTypeDiscount("مرکز رشد، پیش رشد، کوآپ"), {
    percent: 80,
    source: "growth_center",
  });
  assert.equal(
    calculateCartPricing({
      pricesTomans: [1_000_000],
      signupModel: "مرکز رشد، پیش رشد، کوآپ",
    }).finalPayableTomans,
    200_000,
  );
});

test("Arrazi-company registrations receive 50 percent", () => {
  assert.deepEqual(registrationTypeDiscount("شرکت های اراضی و استیجاری"), {
    percent: 50,
    source: "arrazi_companies",
  });
  assert.equal(
    calculateCartPricing({
      pricesTomans: [1_000_000],
      signupModel: "شرکت های اراضی و استیجاری",
    }).finalPayableTomans,
    500_000,
  );
});

test("unrelated registration types receive no automatic discount", () => {
  assert.equal(registrationTypeDiscount("آزاد").percent, 0);
});

test("Persian variants and surrounding whitespace are normalized", () => {
  assert.equal(
    registrationTypeDiscount("  مركز رشد، پيش رشد، كوآپ  ").percent,
    80,
  );
  assert.equal(
    registrationTypeDiscount("شرکت\u200cهای اراضی و استیجاری").percent,
    50,
  );
});

test("a profile registration-type change affects the next calculation", () => {
  const free = calculateCartPricing({
    pricesTomans: [100_000],
    signupModel: "آزاد",
  });
  const growth = calculateCartPricing({
    pricesTomans: [100_000],
    signupModel: "مرکز رشد، پیش رشد، کوآپ",
  });
  assert.equal(free.finalPayableTomans, 100_000);
  assert.equal(growth.finalPayableTomans, 20_000);
});

test("historical automatic, quantity, and manual discounts stack in order", () => {
  const pricing = calculateCartPricing({
    pricesTomans: [100_000, 100_000],
    signupModel: "مرکز رشد، پیش رشد، کوآپ",
    manualDiscountPercent: 20,
  });

  assert.equal(pricing.automaticDiscountAmountTomans, 160_000);
  assert.equal(pricing.quantityDiscountAmountTomans, 2_000);
  assert.equal(pricing.manualDiscountAmountTomans, 7_600);
  assert.equal(pricing.finalPayableTomans, 30_400);
  assert.equal(pricing.appliedDiscountSource, "stacked");
});

test("an invalid manual discount leaves the valid automatic discount intact", () => {
  const pricing = calculateCartPricing({
    pricesTomans: [100_000],
    signupModel: "مرکز رشد، پیش رشد، کوآپ",
    manualDiscountPercent: 0,
  });
  assert.equal(pricing.automaticDiscountPercent, 80);
  assert.equal(pricing.manualDiscountPercent, 0);
  assert.equal(pricing.finalPayableTomans, 20_000);
});

test("a browser-supplied automatic percentage is ignored", () => {
  const pricing = calculateCartPricing({
    pricesTomans: [100_000],
    signupModel: "آزاد",
    automaticDiscountPercent: 99,
  } as Parameters<typeof calculateCartPricing>[0] & {
    automaticDiscountPercent: number;
  });

  assert.equal(pricing.automaticDiscountPercent, 0);
  assert.equal(pricing.finalPayableTomans, 100_000);
});

test("eligible Innovation Fund Tavana registration receives exactly 72 percent subsidy", () => {
  const pricing = calculateCartPricing({
    pricesTomans: [1_000_000],
    signupModel: INNOVATION_FUND_SIGNUP_MODEL,
    innovationFundEligible: true,
    tavanaCourseFlags: [true],
  });

  assert.equal(pricing.automaticDiscountPercent, 72);
  assert.equal(pricing.automaticDiscountAmountTomans, 720_000);
  assert.equal(pricing.finalPayableTomans, 280_000);
  assert.equal(pricing.automaticDiscountSource, "innovation_fund_tavana");
  assert.equal(pricing.couponBlockedByAutomaticDiscount, true);
});

test("persisted Innovation Fund profile eligibility is exact and trimmed", () => {
  assert.equal(
    evaluateInnovationFundProfile(INNOVATION_FUND_SIGNUP_MODEL, " پاسخ "),
    "eligible",
  );
  assert.equal(
    evaluateInnovationFundProfile(INNOVATION_FUND_SIGNUP_MODEL, null),
    "missing_answer",
  );
  assert.equal(
    evaluateInnovationFundProfile(INNOVATION_FUND_SIGNUP_MODEL, " \n\t "),
    "missing_answer",
  );
  assert.equal(
    evaluateInnovationFundProfile("آزاد", "پاسخ قدیمی"),
    "wrong_signup_model",
  );
});

test("Innovation Fund pricing floors subsidy and pays the exact remainder", () => {
  for (const originalAmount of [0, 1, 99, 101, 123_457, 9_007_199_254_740]) {
    const quote = calculateInnovationFundQuote(originalAmount, true);
    assert.equal(
      quote.automaticDiscountAmount,
      Math.floor((originalAmount * 72) / 100),
    );
    assert.equal(
      quote.payableAmount,
      originalAmount - quote.automaticDiscountAmount,
    );
  }
});

test("Innovation Fund eligibility never discounts a non-Tavana course", () => {
  const pricing = calculateCartPricing({
    pricesTomans: [1_000_000],
    signupModel: INNOVATION_FUND_SIGNUP_MODEL,
    innovationFundEligible: true,
    tavanaCourseFlags: [false],
  });
  assert.equal(pricing.automaticDiscountPercent, 0);
  assert.equal(pricing.finalPayableTomans, 1_000_000);
});

test("unsaved or ineligible profile state cannot activate Innovation Fund pricing", () => {
  for (const input of [
    { signupModel: "آزاد", innovationFundEligible: false },
    {
      signupModel: INNOVATION_FUND_SIGNUP_MODEL,
      innovationFundEligible: false,
    },
  ]) {
    const pricing = calculateCartPricing({
      pricesTomans: [100_000],
      tavanaCourseFlags: [true],
      ...input,
      isInnovationFundEligible: true,
      payableAmount: 1,
    } as Parameters<typeof calculateCartPricing>[0] & {
      isInnovationFundEligible: boolean;
      payableAmount: number;
    });
    assert.equal(pricing.finalPayableTomans, 100_000);
  }
});

test("Innovation Fund subsidy does not stack with a coupon", () => {
  const pricing = calculateCartPricing({
    pricesTomans: [100_000],
    signupModel: INNOVATION_FUND_SIGNUP_MODEL,
    innovationFundEligible: true,
    tavanaCourseFlags: [true],
    manualDiscountPercent: 50,
  });
  assert.equal(pricing.automaticDiscountAmountTomans, 72_000);
  assert.equal(pricing.manualDiscountPercent, 0);
  assert.equal(pricing.manualDiscountAmountTomans, 0);
  assert.equal(pricing.finalPayableTomans, 28_000);
});

test("mixed carts preserve the Tavana 28 percent amount and price other courses normally", () => {
  const pricing = calculateCartPricing({
    pricesTomans: [100_000, 100_000],
    signupModel: INNOVATION_FUND_SIGNUP_MODEL,
    innovationFundEligible: true,
    tavanaCourseFlags: [true, false],
  });
  assert.equal(pricing.automaticDiscountAmountTomans, 72_000);
  assert.equal(pricing.quantityDiscountAmountTomans, 5_000);
  assert.equal(pricing.finalPayableTomans, 123_000);
});

test("Tavana flags must align with authoritative course prices", () => {
  assert.throws(() =>
    calculateCartPricing({
      pricesTomans: [100_000],
      signupModel: INNOVATION_FUND_SIGNUP_MODEL,
      innovationFundEligible: true,
      tavanaCourseFlags: [],
    }),
  );
});

test("server pricing is owner-scoped and guards expired or exhausted codes", () => {
  const pricingAction = readFileSync(
    "data-layer/cart/getCartPricing.ts",
    "utf8",
  );
  const paymentRoute = readFileSync("app/api/payment/route.ts", "utf8");

  for (const source of [pricingAction, paymentRoute]) {
    assert.match(source, /user_id = \$2/);
    assert.match(source, /session\.user_id/);
    assert.match(source, /expires_at IS NULL OR expires_at > NOW\(\)/);
    assert.match(source, /max_uses IS NULL OR uses_count < max_uses/);
    assert.match(source, /program_key = 'tavana'/);
    assert.match(source, /getInnovationFundEligibility/);
  }
});

test("persisted profile is the only Innovation Fund eligibility source", () => {
  const eligibility = readFileSync(
    "data-layer/cart/getInnovationFundEligibility.ts",
    "utf8",
  );
  assert.match(eligibility, /FROM users_info/);
  assert.match(eligibility, /WHERE user_id = \$1/);
  assert.match(eligibility, /evaluateInnovationFundProfile/);
  assert.doesNotMatch(eligibility, /request|NextRequest|FormData/);
});

test("payment snapshots its quote and receipt validates the callback amount", () => {
  const payment = readFileSync("app/api/payment/route.ts", "utf8");
  const receipt = readFileSync("app/api/receipt/route.ts", "utf8");
  assert.match(payment, /quoted_original_amount_rials = \$5/);
  assert.match(payment, /quoted_payable_amount_rials = \$8/);
  assert.match(payment, /pricing\.amountRials/);
  assert.match(receipt, /parsedExpected !== amountRials/);
  assert.match(receipt, /pay = quoted_payable_amount_rials/);
  assert.doesNotMatch(receipt, /getInnovationFundEligibility/);
});

test("cart, checkout, and payment recalculate subsidy from server data", () => {
  const cart = readFileSync("app/api/cart/route.ts", "utf8");
  const pricing = readFileSync("data-layer/cart/getCartPricing.ts", "utf8");
  const payment = readFileSync("app/api/payment/route.ts", "utf8");
  for (const source of [cart, pricing, payment]) {
    assert.match(source, /getInnovationFundEligibility/);
    assert.match(source, /program_key = 'tavana'/);
  }
  assert.match(payment, /INNOVATION_FUND_COUPON_NOT_COMBINABLE/);
});

test("Tavana registration and cart display the original, subsidy, and payable amounts", () => {
  const landing = readFileSync("features/toana/TavanaLandingPage.tsx", "utf8");
  const summary = readFileSync(
    "features/dashboard/cart/components/CartSummary.tsx",
    "utf8",
  );
  assert.match(landing, /هزینه اصلی/);
  assert.match(landing, /یارانه صندوق نوآوری و شکوفایی: ۷۲٪/);
  assert.match(landing, /مبلغ قابل پرداخت/);
  assert.match(summary, /شما ۲۸٪ هزینه اصلی دوره توانا را می‌پردازید/);
  const hero = landing.slice(
    landing.indexOf('id="intro"'),
    landing.indexOf('id="learning-path"'),
  );
  assert.doesNotMatch(hero, /displayedPrice|مبلغ قابل پرداخت|هزینه اصلی/);
});

test("cart toman total and SEP rial amount are identical calculations", () => {
  const pricing = calculateCartPricing({
    pricesTomans: [123_457],
    signupModel: "شرکت های اراضی و استیجاری",
    manualDiscountPercent: 17,
    withTax: true,
  });
  assert.ok(Number.isSafeInteger(pricing.finalPayableTomans));
  assert.ok(Number.isSafeInteger(pricing.amountRials));
  assert.equal(pricing.amountRials, pricing.finalPayableTomans * 10);
});

test("negative, unsafe, and NaN prices are rejected", () => {
  assert.throws(() =>
    calculateCartPricing({
      pricesTomans: [-1],
      signupModel: null,
    }),
  );
  assert.throws(() =>
    calculateCartPricing({
      pricesTomans: [Number.NaN],
      signupModel: null,
    }),
  );
  assert.throws(() =>
    calculateCartPricing({
      pricesTomans: [Number.MAX_SAFE_INTEGER],
      signupModel: null,
      withTax: true,
    }),
  );
});
