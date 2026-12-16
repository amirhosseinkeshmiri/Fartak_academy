const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function neutralizeSpreadsheetCell<T>(value: T): T | string {
  if (typeof value !== "string" || !FORMULA_PREFIX.test(value)) {
    return value;
  }
  return `'${value}`;
}
