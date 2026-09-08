export const MANUAL_CERTIFICATE_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
export const MANUAL_CERTIFICATE_MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export type ManualCertificateFields = {
  firstNameFa: string;
  lastNameFa: string;
  firstNameEn: string;
  lastNameEn: string;
  nationalCode: string;
  companyName: string;
  courseId: string;
};

export function normalizeCertificateDigits(value: string): string {
  return value
    .trim()
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

export function validateManualCertificateFields(
  input: ManualCertificateFields,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const required: Array<[keyof ManualCertificateFields, string]> = [
    ["firstNameFa", "نام فارسی"],
    ["lastNameFa", "نام خانوادگی فارسی"],
    ["firstNameEn", "نام انگلیسی"],
    ["lastNameEn", "نام خانوادگی انگلیسی"],
    ["nationalCode", "کد ملی"],
    ["companyName", "شرکت / سازمان"],
    ["courseId", "دوره"],
  ];

  for (const [field, label] of required) {
    const value = input[field].trim();
    if (!value) errors[field] = `${label} الزامی است.`;
    else if (value.length > 200)
      errors[field] = `${label} بیش از حد طولانی است.`;
  }

  const normalizedNationalCode = normalizeCertificateDigits(input.nationalCode);
  if (normalizedNationalCode && !/^\d{10}$/.test(normalizedNationalCode)) {
    errors.nationalCode = "کد ملی باید ۱۰ رقم باشد.";
  }

  return errors;
}

export function hasValidCertificateImageSignature(
  bytes: Uint8Array,
  mimeType: string,
): boolean {
  if (mimeType === "image/jpeg") {
    return (
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff
    );
  }
  if (mimeType === "image/png") {
    const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return (
      bytes.length >= signature.length &&
      signature.every((byte, index) => bytes[index] === byte)
    );
  }
  if (mimeType === "image/webp") {
    return (
      bytes.length >= 12 &&
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
    );
  }
  return false;
}
