export type CartResponseState = "ready" | "empty" | "unavailable";
export type CartErrorCategory =
  | "authentication"
  | "server"
  | "invalid_response";

export type CartApiSuccess<TCart = unknown> = {
  success: true;
  status: CartResponseState;
  res: TCart[];
  unavailableCourseIds: string[];
  requestId: string;
  buildVersion?: string;
};

export type CartApiError = {
  success: false;
  status: "unauthenticated" | "error";
  error: {
    code: "UNAUTHORIZED" | "CART_LOAD_FAILED";
    message: string;
  };
  requestId: string;
};

export class CartLoadError extends Error {
  public readonly category: CartErrorCategory;
  public readonly httpStatus: number;
  public readonly requestId?: string;

  constructor(
    category: CartErrorCategory,
    httpStatus: number,
    requestId?: string,
  ) {
    super(category);
    this.name = "CartLoadError";
    this.category = category;
    this.httpStatus = httpStatus;
    this.requestId = requestId;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizeCourseIds(values: unknown[]): string[] {
  return [
    ...new Set(
      values.flatMap((value) => {
        if (typeof value !== "string") return [];
        const normalized = value.trim().toLowerCase();
        return UUID_PATTERN.test(normalized) ? [normalized] : [];
      }),
    ),
  ].sort();
}

export function computeUnavailableCourseIds(
  cartCourseIds: unknown[],
  availableCourseIds: unknown[],
): string[] {
  const available = new Set(normalizeCourseIds(availableCourseIds));
  return normalizeCourseIds(cartCourseIds).filter(
    (courseId) => !available.has(courseId),
  );
}

export function blockingUnavailableCourseIds(
  unavailableCourseIds: string[],
  availableCourseIds: unknown[],
): string[] {
  return normalizeCourseIds(availableCourseIds).length === 0
    ? unavailableCourseIds
    : [];
}

export function frontendUnavailableCourseIds(
  status: CartResponseState,
  unavailableCourseIds: string[],
): string[] {
  return status === "unavailable" ? unavailableCourseIds : [];
}

export function classifyCart<TCart>(
  carts: TCart[],
  unavailableCourseIds: string[],
  requestId: string,
): CartApiSuccess<TCart> {
  if (unavailableCourseIds.length > 0) {
    return {
      success: true,
      status: "unavailable",
      res: carts,
      unavailableCourseIds,
      requestId,
    };
  }

  return {
    success: true,
    status: carts.length === 0 ? "empty" : "ready",
    res: carts,
    unavailableCourseIds: [],
    requestId,
  };
}

export function parseCartResponse<TCart>(
  httpStatus: number,
  body: unknown,
): CartApiSuccess<TCart> {
  if (!isRecord(body)) {
    throw new CartLoadError("invalid_response", httpStatus);
  }

  const requestId =
    typeof body.requestId === "string" ? body.requestId : undefined;

  if (httpStatus === 401) {
    throw new CartLoadError("authentication", httpStatus, requestId);
  }

  if (
    body.success !== true ||
    !Array.isArray(body.res) ||
    !Array.isArray(body.unavailableCourseIds) ||
    !body.unavailableCourseIds.every(
      (courseId) => typeof courseId === "string" && courseId.trim().length > 0,
    ) ||
    !["ready", "empty", "unavailable"].includes(String(body.status))
  ) {
    throw new CartLoadError(
      httpStatus >= 500 ? "server" : "invalid_response",
      httpStatus,
      requestId,
    );
  }

  if (httpStatus >= 500) {
    throw new CartLoadError("server", httpStatus, requestId);
  }

  if (httpStatus !== 200 && httpStatus !== 409) {
    throw new CartLoadError("invalid_response", httpStatus, requestId);
  }

  if (
    (body.status === "unavailable" && body.unavailableCourseIds.length === 0) ||
    (body.status !== "unavailable" && body.unavailableCourseIds.length > 0)
  ) {
    throw new CartLoadError("invalid_response", httpStatus, requestId);
  }

  return body as CartApiSuccess<TCart>;
}
