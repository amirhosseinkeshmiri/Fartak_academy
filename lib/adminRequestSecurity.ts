const HOST_PATTERN =
  /^(?:localhost|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))*|\d{1,3}(?:\.\d{1,3}){3})(?::\d{1,5})?$/i;

function normalizeOrigin(value: string): string | null {
  try {
    const parsed = new URL(value);
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      parsed.username ||
      parsed.password ||
      parsed.pathname !== "/" ||
      parsed.search ||
      parsed.hash ||
      !HOST_PATTERN.test(parsed.host)
    ) {
      return null;
    }
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

function firstForwardedValue(value: string | null): string | null {
  if (!value) return null;
  const first = value.split(",", 1)[0]?.trim();
  return first || null;
}

export function resolveTrustedRequestOrigin(
  request: Request,
  configuredOrigin = process.env.APP_ORIGIN,
): string | null {
  if (configuredOrigin) return normalizeOrigin(configuredOrigin);

  const forwardedHost = firstForwardedValue(
    request.headers.get("x-forwarded-host"),
  );
  const forwardedProto = firstForwardedValue(
    request.headers.get("x-forwarded-proto"),
  );
  if (forwardedHost || forwardedProto) {
    if (
      !forwardedHost ||
      !forwardedProto ||
      (forwardedProto !== "https" && forwardedProto !== "http") ||
      !HOST_PATTERN.test(forwardedHost)
    ) {
      return null;
    }
    return normalizeOrigin(`${forwardedProto}://${forwardedHost}`);
  }

  try {
    const direct = new URL(request.url);
    const host = request.headers.get("host")?.trim() || direct.host;
    if (!HOST_PATTERN.test(host)) return null;
    return normalizeOrigin(`${direct.protocol}//${host}`);
  } catch {
    return null;
  }
}

export function isTrustedSameOriginMutation(
  request: Request,
  configuredOrigin = process.env.APP_ORIGIN,
): boolean {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return false;
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    // Non-browser and same-origin form clients may omit Origin. Authentication
    // and method checks remain mandatory for those requests.
    return true;
  }

  const normalizedOrigin = normalizeOrigin(origin);
  const trustedOrigin = resolveTrustedRequestOrigin(request, configuredOrigin);
  return Boolean(normalizedOrigin && trustedOrigin && normalizedOrigin === trustedOrigin);
}

export function hasOnlyObjectKeys(
  value: unknown,
  allowedKeys: readonly string[],
): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const allowed = new Set(allowedKeys);
  return Object.keys(value).every((key) => allowed.has(key));
}
