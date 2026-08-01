import { INNOVATION_FUND_DISCOUNT_PERCENT } from "./signupModels.ts";

export type AutomaticDiscountSource =
  | "growth_center"
  | "arrazi_companies"
  | "innovation_fund_tavana"
  | null;

export type CartPricing = {
  subtotalTomans: number;
  automaticDiscountPercent: number;
  automaticDiscountSource: AutomaticDiscountSource;
  automaticDiscountAmountTomans: number;
  quantityDiscountPercent: number;
  quantityDiscountAmountTomans: number;
  manualDiscountPercent: number;
  manualDiscountAmountTomans: number;
  appliedDiscountPercent: number;
  appliedDiscountSource:
    | "none"
    | "automatic"
    | "quantity"
    | "manual"
    | "stacked";
  taxPercent: number;
  taxAmountTomans: number;
  finalPayableTomans: number;
  amountRials: number;
  couponBlockedByAutomaticDiscount: boolean;
};

export type InnovationFundPriceQuote = {
  originalAmount: number;
  automaticDiscountPercent: typeof INNOVATION_FUND_DISCOUNT_PERCENT | 0;
  automaticDiscountAmount: number;
  payableAmount: number;
  discountSource: "innovation_fund" | null;
};

function normalizePersianText(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u200c\u200d]/g, " ")
    .replace(/[،,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function registrationTypeDiscount(signupModel: string | null): {
  percent: number;
  source: AutomaticDiscountSource;
} {
  if (!signupModel) return { percent: 0, source: null };

  const normalized = normalizePersianText(signupModel);
  if (normalized === "مرکز رشد" || normalized === "مرکز رشد پیش رشد کوآپ") {
    return { percent: 80, source: "growth_center" };
  }
  if (
    normalized === "شرکت های اراضی" ||
    normalized === "شرکت های اراضی و استیجاری"
  ) {
    return { percent: 50, source: "arrazi_companies" };
  }

  return { percent: 0, source: null };
}

export function quantityDiscountPercent(count: number): number {
  if (count >= 4) return 15;
  if (count === 3) return 10;
  if (count === 2) return 5;
  return 0;
}

function checkedMoney(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error("Cart prices must be non-negative safe integers");
  }
  return value;
}

export function calculateInnovationFundQuote(
  originalAmount: number,
  eligible: boolean,
): InnovationFundPriceQuote {
  const original = checkedMoney(originalAmount);
  if (!eligible) {
    return {
      originalAmount: original,
      automaticDiscountPercent: 0,
      automaticDiscountAmount: 0,
      payableAmount: original,
      discountSource: null,
    };
  }

  // BigInt keeps the percentage operation exact for every safe-integer price.
  // The subsidy rounds down to whole tomans; payable is always the remainder.
  const discount = Number(
    (BigInt(original) * BigInt(INNOVATION_FUND_DISCOUNT_PERCENT)) / BigInt(100),
  );
  return {
    originalAmount: original,
    automaticDiscountPercent: INNOVATION_FUND_DISCOUNT_PERCENT,
    automaticDiscountAmount: discount,
    payableAmount: checkedMoney(original - discount),
    discountSource: "innovation_fund",
  };
}

function checkedPercent(value: number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(Math.trunc(value), 0), 100);
}

function applyPercent(amount: number, percent: number) {
  const discount = Math.round((amount * percent) / 100);
  return {
    discount,
    remaining: Math.max(amount - discount, 0),
  };
}

export function calculateCartPricing({
  pricesTomans,
  signupModel,
  innovationFundEligible = false,
  tavanaCourseFlags,
  manualDiscountPercent,
  withTax = false,
}: {
  pricesTomans: number[];
  signupModel: string | null;
  innovationFundEligible?: boolean;
  tavanaCourseFlags?: boolean[];
  manualDiscountPercent?: number | null;
  withTax?: boolean;
}): CartPricing {
  const prices = pricesTomans.map(checkedMoney);
  const subtotalTomans = checkedMoney(
    prices.reduce((sum, price) => checkedMoney(sum + price), 0),
  );
  if (tavanaCourseFlags && tavanaCourseFlags.length !== prices.length) {
    throw new Error("Tavana course flags must match cart prices");
  }
  const innovationQuotes = prices.map((price, index) =>
    calculateInnovationFundQuote(
      price,
      innovationFundEligible && Boolean(tavanaCourseFlags?.[index]),
    ),
  );
  const innovationDiscount = checkedMoney(
    innovationQuotes.reduce(
      (sum, quote) => checkedMoney(sum + quote.automaticDiscountAmount),
      0,
    ),
  );
  const hasInnovationFundDiscount =
    innovationFundEligible && Boolean(tavanaCourseFlags?.some(Boolean));
  const nonTavanaSubtotal = checkedMoney(
    prices.reduce(
      (sum, price, index) =>
        innovationFundEligible && tavanaCourseFlags?.[index]
          ? sum
          : checkedMoney(sum + price),
      0,
    ),
  );
  const registrationAutomatic = registrationTypeDiscount(signupModel);
  const automatic = hasInnovationFundDiscount
    ? {
        percent: INNOVATION_FUND_DISCOUNT_PERCENT,
        source: "innovation_fund_tavana" as const,
      }
    : registrationAutomatic;
  const automaticDiscount =
    automatic.source === "innovation_fund_tavana"
      ? innovationDiscount
      : applyPercent(subtotalTomans, automatic.percent).discount;
  const automaticResult = {
    discount: automaticDiscount,
    remaining: checkedMoney(subtotalTomans - automaticDiscount),
  };
  const quantityPercent = quantityDiscountPercent(prices.length);
  // Preserve the 28% Tavana payable amount. Existing quantity pricing remains
  // available only to the other lines in a mixed cart.
  const quantityResult = applyPercent(
    hasInnovationFundDiscount ? nonTavanaSubtotal : automaticResult.remaining,
    quantityPercent,
  );
  const afterQuantity = checkedMoney(
    automaticResult.remaining - quantityResult.discount,
  );
  // Innovation Fund subsidy and coupon codes never stack in the same cart.
  const manualPercent = hasInnovationFundDiscount
    ? 0
    : checkedPercent(manualDiscountPercent);
  const manualResult = applyPercent(afterQuantity, manualPercent);
  const taxPercent = withTax ? 10 : 0;
  const taxAmountTomans = Math.round(
    (manualResult.remaining * taxPercent) / 100,
  );
  const finalPayableTomans = checkedMoney(
    manualResult.remaining + taxAmountTomans,
  );
  const amountRials = checkedMoney(finalPayableTomans * 10);

  const sources = [
    automatic.percent > 0 ? "automatic" : null,
    quantityPercent > 0 ? "quantity" : null,
    manualPercent > 0 ? "manual" : null,
  ].filter(Boolean);
  const totalDiscount =
    automaticResult.discount + quantityResult.discount + manualResult.discount;

  return {
    subtotalTomans,
    automaticDiscountPercent: automatic.percent,
    automaticDiscountSource: automatic.source,
    automaticDiscountAmountTomans: automaticResult.discount,
    quantityDiscountPercent: quantityPercent,
    quantityDiscountAmountTomans: quantityResult.discount,
    manualDiscountPercent: manualPercent,
    manualDiscountAmountTomans: manualResult.discount,
    appliedDiscountPercent:
      subtotalTomans === 0
        ? 0
        : Math.round((totalDiscount * 100) / subtotalTomans),
    appliedDiscountSource:
      sources.length === 0
        ? "none"
        : sources.length === 1
          ? (sources[0] as "automatic" | "quantity" | "manual")
          : "stacked",
    taxPercent,
    taxAmountTomans,
    finalPayableTomans,
    amountRials,
    couponBlockedByAutomaticDiscount: hasInnovationFundDiscount,
  };
}
