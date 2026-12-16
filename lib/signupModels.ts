export const INNOVATION_FUND_SIGNUP_MODEL = "صندوق نوآوری و شکوفایی";
export const INNOVATION_FUND_DISCOUNT_PERCENT = 72 as const;
export const INNOVATION_FUND_PAYABLE_PERCENT = 28 as const;

export const SIGNUP_MODEL_VALUES = [
  "آزاد",
  "مرکز رشد، پیش رشد، کوآپ",
  "شرکت های اراضی و استیجاری",
  INNOVATION_FUND_SIGNUP_MODEL,
] as const;

export const SIGNUP_MODEL_OPTIONS = SIGNUP_MODEL_VALUES.map((value) => ({
  value,
  label: value,
}));

export const INNOVATION_FUND_QUESTION =
  "لطفاً پاسخ خود را در این قسمت وارد کنید.";
export const INNOVATION_FUND_ANSWER_REQUIRED_MESSAGE =
  "پاسخ به این سؤال برای مدل ثبت‌نام «صندوق نوآوری و شکوفایی» الزامی است.";
export const INNOVATION_FUND_ANSWER_MAX_LENGTH = 2000;

export type SignupModel = (typeof SIGNUP_MODEL_VALUES)[number];

export type InnovationFundProfileReason =
  | "eligible"
  | "wrong_signup_model"
  | "missing_answer";

export function evaluateInnovationFundProfile(
  signupModel: string | null,
  innovationFundAnswer: string | null,
): InnovationFundProfileReason {
  if (signupModel !== INNOVATION_FUND_SIGNUP_MODEL) {
    return "wrong_signup_model";
  }
  return innovationFundAnswer?.trim().length ? "eligible" : "missing_answer";
}

export type InnovationFundAnswerResult =
  | { success: true; value: string | null }
  | { success: false; message: string };

export function innovationFundAnswerForSave(
  signupModel: string,
  answer: unknown,
): InnovationFundAnswerResult {
  if (signupModel !== INNOVATION_FUND_SIGNUP_MODEL) {
    return { success: true, value: null };
  }
  const value = typeof answer === "string" ? answer.trim() : "";
  if (!value) {
    return {
      success: false,
      message: INNOVATION_FUND_ANSWER_REQUIRED_MESSAGE,
    };
  }
  if (value.length > INNOVATION_FUND_ANSWER_MAX_LENGTH) {
    return {
      success: false,
      message: "پاسخ نباید بیشتر از ۲۰۰۰ نویسه باشد.",
    };
  }
  return { success: true, value };
}
