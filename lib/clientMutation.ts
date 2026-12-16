export type SafeMutationPayload = Record<string, unknown>;

export async function safelyParseMutationResponse(
  response: Response,
): Promise<SafeMutationPayload> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) return {};

  try {
    const payload: unknown = await response.json();
    return payload !== null &&
      typeof payload === "object" &&
      !Array.isArray(payload)
      ? (payload as SafeMutationPayload)
      : {};
  } catch {
    return {};
  }
}

export function mutationMessage(
  payload: SafeMutationPayload,
  fallback: string,
): string {
  if (typeof payload.message === "string" && payload.message.trim()) {
    return payload.message;
  }
  if (typeof payload.error === "string" && payload.error.trim()) {
    return payload.error;
  }
  return fallback;
}
