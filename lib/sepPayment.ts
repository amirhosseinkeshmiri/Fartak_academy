export const SEP_TOKEN_URL = "https://sep.shaparak.ir/onlinepg/onlinepg";
export const SEP_SEND_TOKEN_URL = "https://sep.shaparak.ir/OnlinePG/SendToken";
export const SEP_VERIFY_URL =
  "https://sep.shaparak.ir/verifyTxnRandomSessionkey/ipg/VerifyTransaction";
export const SEP_CALLBACK_PATH = "/api/receipt";
export const SEP_PRODUCTION_CALLBACK_HOST = "academy.fartaksfp.com";

export type SepCallbackResolution =
  | { ok: true; url: string }
  | {
      ok: false;
      reason:
        | "missing"
        | "malformed"
        | "invalid_path"
        | "insecure_production_url"
        | "untrusted_production_host";
    };

export function resolveSepCallbackUrl(
  value: string | undefined,
  nodeEnv: string | undefined,
): SepCallbackResolution {
  const configuredValue = value?.trim();
  if (!configuredValue) return { ok: false, reason: "missing" };

  let callbackUrl: URL;
  try {
    callbackUrl = new URL(configuredValue);
  } catch {
    return { ok: false, reason: "malformed" };
  }

  if (
    callbackUrl.pathname !== SEP_CALLBACK_PATH ||
    callbackUrl.search ||
    callbackUrl.hash ||
    callbackUrl.username ||
    callbackUrl.password
  ) {
    return { ok: false, reason: "invalid_path" };
  }

  if (nodeEnv === "production") {
    if (callbackUrl.protocol !== "https:") {
      return { ok: false, reason: "insecure_production_url" };
    }
    if (callbackUrl.host !== SEP_PRODUCTION_CALLBACK_HOST) {
      return { ok: false, reason: "untrusted_production_host" };
    }
  }

  return { ok: true, url: callbackUrl.toString() };
}

export function createSepTokenPayload({
  terminalId,
  amountRials,
  resNumber,
  callbackUrl,
  cellNumber,
}: {
  terminalId: string;
  amountRials: number;
  resNumber: string;
  callbackUrl: string;
  cellNumber: string;
}) {
  return {
    action: "token",
    TerminalId: terminalId,
    Amount: amountRials,
    ResNum: resNumber,
    RedirectUrl: callbackUrl,
    CellNumber: cellNumber,
  };
}

export function createSepVerificationPayload(
  refNum: string,
  terminalId: string,
) {
  return {
    RefNum: refNum,
    TerminalNumber: terminalId,
  };
}

export async function requestSepToken(payload: ReturnType<typeof createSepTokenPayload>): Promise<
  | { ok: true; redirectUrl: string }
  | {
      ok: false;
      reason: "network" | "http" | "invalid_json" | "missing_token";
      upstreamStatus?: number;
    }
> {
  let response: Response;
  try {
    response = await fetch(SEP_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return { ok: false, reason: "network" };
  }

  const upstreamStatus = response.status;
  if (!response.ok) return { ok: false, reason: "http", upstreamStatus };

  let data;
  try {
    data = await response.json();
  } catch {
    return { ok: false, reason: "invalid_json", upstreamStatus };
  }

  if (typeof data?.token !== "string" || !data.token.trim()) {
    return { ok: false, reason: "missing_token", upstreamStatus };
  }

  const redirectUrl = new URL(SEP_SEND_TOKEN_URL);
  redirectUrl.searchParams.set("token", data.token);
  return { ok: true, redirectUrl: redirectUrl.toString() };
}

export function isSuccessfulSepVerification(
  response: Record<string, unknown> | null,
): boolean {
  return response?.ResultCode === 0;
}
