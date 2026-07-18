export type PublicImageKind = "course" | "lms-course" | "blog";

const PREFIXES: Record<PublicImageKind, readonly string[]> = {
  course: ["/images/courses/", "/uploads/courses/"],
  "lms-course": ["/images/lms/courses/", "/uploads/lms/courses/"],
  blog: ["/images/blog/", "/uploads/blog/"],
};

function safeDecode(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

export function normalizePublicImageUrl(
  value: string | null | undefined,
  kind: PublicImageKind,
): string | null {
  if (!value) return null;

  const withoutQuery = value.trim().replace(/\\/g, "/").split(/[?#]/, 1)[0];
  if (!withoutQuery.startsWith("/") || withoutQuery.startsWith("//")) {
    return null;
  }

  const segments = withoutQuery.split("/").filter(Boolean);
  if (segments.length === 0) return null;

  const encodedSegments: string[] = [];
  for (const segment of segments) {
    const decoded = safeDecode(segment);
    if (
      decoded === null ||
      decoded === "." ||
      decoded === ".." ||
      decoded.includes("/") ||
      decoded.includes("\\") ||
      decoded.includes("\0")
    ) {
      return null;
    }
    encodedSegments.push(encodeURIComponent(decoded));
  }

  const normalized = `/${encodedSegments.join("/")}`;
  return PREFIXES[kind].some((prefix) => normalized.startsWith(prefix))
    ? normalized
    : null;
}

export function publicImageProxyUrl(
  value: string | null | undefined,
  kind: PublicImageKind,
): string {
  const normalized = normalizePublicImageUrl(value, kind);
  if (!normalized) return "/images/placeholder.svg";
  return `/api/public-image?kind=${encodeURIComponent(kind)}&src=${encodeURIComponent(normalized)}`;
}

export function uploadRelativePath(normalizedUrl: string): string | null {
  if (normalizedUrl.startsWith("/uploads/")) {
    return normalizedUrl.slice("/uploads/".length);
  }
  if (normalizedUrl.startsWith("/images/")) {
    return normalizedUrl.slice("/images/".length);
  }
  return null;
}
