import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  calculateCartPricing,
  registrationTypeDiscount,
} from "../lib/cartPricing.ts";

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
  }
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
