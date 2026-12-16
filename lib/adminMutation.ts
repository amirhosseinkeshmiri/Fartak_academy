export type AdminMutationCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "FORBIDDEN"
  | "DEPENDENCY_BLOCKED"
  | "DATABASE_ERROR";

export type AdminMutationResult<T = undefined> =
  | {
      success: true;
      message: string;
      code?: string;
      data?: T;
    }
  | {
      success: false;
      message: string;
      code: AdminMutationCode;
      fieldErrors?: Record<string, string[]>;
    };

export const ADMIN_MUTATION_HTTP_STATUS: Record<AdminMutationCode, number> = {
  VALIDATION_ERROR: 400,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  DEPENDENCY_BLOCKED: 409,
  DATABASE_ERROR: 500,
};

export function adminMutationHttpStatus(
  result: AdminMutationResult<unknown>,
  successStatus = 200,
): number {
  return result.success
    ? successStatus
    : ADMIN_MUTATION_HTTP_STATUS[result.code];
}

export function isPositiveInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}

export function validateRequiredText(
  value: unknown,
  options: { label: string; min?: number; max: number },
): string | null {
  if (typeof value !== "string" || !value.trim()) {
    return `${options.label} الزامی است.`;
  }
  const length = value.trim().length;
  if (options.min && length < options.min) {
    return `${options.label} باید حداقل ${options.min} نویسه باشد.`;
  }
  if (length > options.max) {
    return `${options.label} نباید بیشتر از ${options.max} نویسه باشد.`;
  }
  return null;
}

export function normalizeIranianPhone(value: string): string {
  return value
    .trim()
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

export function isValidIranianMobile(value: string): boolean {
  return /^09\d{9}$/.test(normalizeIranianPhone(value));
}
