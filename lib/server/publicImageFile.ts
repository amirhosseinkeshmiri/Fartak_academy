import "server-only";

import { readFile } from "fs/promises";
import { isAbsolute, join, relative, resolve } from "path";
import {
  normalizePublicImageUrl,
  uploadRelativePath,
  type PublicImageKind,
} from "@/lib/publicImagePath";

const CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  svg: "image/svg+xml",
};

export type ResolvedPublicImage = {
  body: Buffer;
  contentType: string;
  fallbackReason?: "invalid-path" | "missing-or-invalid";
};

function publicUploadRoot(): string {
  const configured = process.env.FARTAK_PUBLIC_UPLOAD_DIR?.trim();
  return configured
    ? resolve(configured)
    : join(process.cwd(), "public", "uploads");
}

function containedPath(root: string, relativePath: string): string | null {
  const candidate = resolve(root, relativePath);
  const relation = relative(resolve(root), candidate);
  if (
    relation === "" ||
    (!relation.startsWith("..") && !isAbsolute(relation))
  ) {
    return candidate;
  }
  return null;
}

function contentTypeFor(path: string): string | null {
  const extension = path.split(".").pop()?.toLowerCase() ?? "";
  return CONTENT_TYPES[extension] ?? null;
}

function hasValidSignature(buffer: Buffer, contentType: string): boolean {
  if (contentType === "image/jpeg") {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }
  if (contentType === "image/png") {
    return (
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      )
    );
  }
  if (contentType === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (contentType === "image/svg+xml") {
    const prefix = buffer.subarray(0, 512).toString("utf8").trimStart();
    return prefix.startsWith("<svg") || prefix.startsWith("<?xml");
  }
  return false;
}

async function readValidImage(path: string): Promise<ResolvedPublicImage | null> {
  const contentType = contentTypeFor(path);
  if (!contentType) return null;

  try {
    const body = await readFile(path);
    if (body.length === 0 || !hasValidSignature(body, contentType)) return null;
    return { body, contentType };
  } catch {
    return null;
  }
}

async function placeholder(
  fallbackReason: ResolvedPublicImage["fallbackReason"],
): Promise<ResolvedPublicImage> {
  const image = await readValidImage(
    join(process.cwd(), "public", "images", "placeholder.svg"),
  );
  if (!image) {
    throw new Error("The committed image placeholder is missing or invalid");
  }
  return { ...image, fallbackReason };
}

export async function resolvePublicImage(
  source: string | null,
  kind: PublicImageKind,
): Promise<ResolvedPublicImage> {
  const normalized = normalizePublicImageUrl(source, kind);
  if (!normalized) return placeholder("invalid-path");

  const decodedPath = normalized
    .split("/")
    .filter(Boolean)
    .map((segment) => decodeURIComponent(segment))
    .join("/");

  const candidates: string[] = [];
  if (normalized.startsWith("/images/")) {
    const bundled = containedPath(join(process.cwd(), "public"), decodedPath);
    if (bundled) candidates.push(bundled);
  }

  const relativeUpload = uploadRelativePath(normalized);
  if (relativeUpload) {
    const decodedUpload = relativeUpload
      .split("/")
      .map((segment) => decodeURIComponent(segment))
      .join("/");
    const uploaded = containedPath(publicUploadRoot(), decodedUpload);
    if (uploaded) candidates.push(uploaded);
  }

  for (const candidate of candidates) {
    const image = await readValidImage(candidate);
    if (image) return image;
  }

  return placeholder("missing-or-invalid");
}
