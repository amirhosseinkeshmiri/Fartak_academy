export const FAILED_PAYMENT_STATES = [
  "CanceledByUser",
  "Failed",
  "SessionIsNull",
  "InvalidParameters",
  "MerchantIpAddressIsInvalid",
  "TokenNotFound",
  "TokenRequired",
  "TerminalNotFound",
  "MultisettlePolicyErrors",
] as const;

export type PaymentReceiptCookie = {
  version: 2;
  outcome: "success" | "failed";
  State: string;
  ResNum?: string;
  Amount?: number;
};

export function parsePaymentAmount(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;

  const normalized = String(value).trim();
  if (!/^\d+$/.test(normalized)) return null;

  const amount = Number(normalized);
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

export function createPaymentReceiptCookie({
  success,
  callbackState,
  resNum,
  amount,
}: {
  success: boolean;
  callbackState?: unknown;
  resNum?: unknown;
  amount?: unknown;
}): PaymentReceiptCookie {
  const normalizedCallbackState = String(callbackState ?? "");
  const knownFailure = FAILED_PAYMENT_STATES.find(
    (state) => state === normalizedCallbackState,
  );
  const safeResNum =
    typeof resNum === "string" && resNum.length <= 100 ? resNum : undefined;
  const safeAmount = parsePaymentAmount(amount);

  return {
    version: 2,
    outcome: success ? "success" : "failed",
    State: success ? "OK" : (knownFailure ?? "Failed"),
    ...(safeResNum ? { ResNum: safeResNum } : {}),
    ...(safeAmount !== null ? { Amount: safeAmount } : {}),
  };
}
