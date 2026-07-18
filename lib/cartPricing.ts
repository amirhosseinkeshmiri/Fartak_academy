export type AutomaticDiscountSource =
  | "growth_center"
  | "arrazi_companies"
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
  manualDiscountPercent,
  withTax = false,
}: {
  pricesTomans: number[];
  signupModel: string | null;
  manualDiscountPercent?: number | null;
  withTax?: boolean;
}): CartPricing {
  const prices = pricesTomans.map(checkedMoney);
  const subtotalTomans = checkedMoney(
    prices.reduce((sum, price) => checkedMoney(sum + price), 0),
  );
  const automatic = registrationTypeDiscount(signupModel);
  const automaticResult = applyPercent(subtotalTomans, automatic.percent);
  const quantityPercent = quantityDiscountPercent(prices.length);
  const quantityResult = applyPercent(
    automaticResult.remaining,
    quantityPercent,
  );
  const manualPercent = checkedPercent(manualDiscountPercent);
  const manualResult = applyPercent(quantityResult.remaining, manualPercent);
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
  };
}
