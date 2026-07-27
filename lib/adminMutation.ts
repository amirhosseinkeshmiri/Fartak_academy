export type AdminMutationCode =
  | "INVALID_INPUT"
  | "NOT_FOUND"
  | "ALREADY_EXISTS"
  | "ROLE_CONFLICT"
  | "DATABASE_ERROR";

export type AdminMutationResult<T extends Record<string, unknown> = Record<string, never>> =
  | ({ success: true; message: string; code?: AdminMutationCode } & T)
  | {
      success: false;
      message: string;
      code: AdminMutationCode;
      fieldErrors?: Record<string, string>;
    };

export function normalizeIranianPhone(value: string): string {
  return value
    .trim()
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

export function isValidIranianMobile(value: string): boolean {
  return /^09\d{9}$/.test(normalizeIranianPhone(value));
}
