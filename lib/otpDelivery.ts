export const MELIPAYAMAK_OTP_ENDPOINT =
  "https://console.melipayamak.com/api/send/otp";

export type OtpDeliveryStage =
  | "provider_called"
  | "provider_response_success"
  | "provider_response_failure"
  | "otp_generated"
  | "database_saved";

export type OtpDeliveryResult =
  | { ok: true }
  | {
      ok: false;
      reason: "invalid_phone" | "missing_configuration" | "provider_failure";
    };

export function isValidOtpPhone(phone: unknown): phone is string {
  return typeof phone === "string" && /^09\d{9}$/.test(phone);
}

export async function deliverOtp({
  phone,
  providerToken,
  fetchProvider,
  saveOtp,
  onStage,
}: {
  phone: unknown;
  providerToken: string | undefined;
  fetchProvider: typeof fetch;
  saveOtp: (phone: string, otpCode: string) => Promise<void>;
  onStage?: (stage: OtpDeliveryStage) => void;
}): Promise<OtpDeliveryResult> {
  if (!isValidOtpPhone(phone)) {
    return { ok: false, reason: "invalid_phone" };
  }

  const token = providerToken?.trim();
  if (!token) {
    return { ok: false, reason: "missing_configuration" };
  }

  let providerResponse: Response;
  let providerBody: unknown;
  try {
    onStage?.("provider_called");
    providerResponse = await fetchProvider(
      `${MELIPAYAMAK_OTP_ENDPOINT}/${encodeURIComponent(token)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: phone }),
      },
    );
    providerBody = await providerResponse.json();
  } catch {
    onStage?.("provider_response_failure");
    return { ok: false, reason: "provider_failure" };
  }

  if (!providerResponse.ok) {
    onStage?.("provider_response_failure");
    return { ok: false, reason: "provider_failure" };
  }
  onStage?.("provider_response_success");

  if (
    typeof providerBody !== "object" ||
    providerBody === null ||
    !("code" in providerBody) ||
    (typeof providerBody.code !== "string" &&
      typeof providerBody.code !== "number") ||
    String(providerBody.code).length === 0
  ) {
    return { ok: false, reason: "provider_failure" };
  }

  const otpCode = String(providerBody.code);
  onStage?.("otp_generated");
  await saveOtp(phone, otpCode);
  onStage?.("database_saved");

  return { ok: true };
}
