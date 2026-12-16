import { randomUUID } from "crypto";
import { mkdir, rename, unlink, writeFile } from "fs/promises";
import { basename, extname, join, normalize, sep } from "path";
import { NextResponse } from "next/server";

const DEFAULT_PRIVATE_ROOT = join(process.cwd(), "private-storage");

export function privateStorageRoot(): string {
  return process.env.FARTAK_PRIVATE_STORAGE_DIR || DEFAULT_PRIVATE_ROOT;
}

export function privateLmsStoragePath(...segments: string[]): string {
  return join(privateStorageRoot(), "lms", ...segments);
}

const LMS_FILE_TYPES = {
  ".pdf": ["application/pdf"],
  ".doc": ["application/msword"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  ".xls": ["application/vnd.ms-excel"],
  ".xlsx": [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ],
  ".zip": ["application/zip", "application/x-zip-compressed"],
  ".png": ["image/png"],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
} as const;

const DANGEROUS_EXTENSION_PARTS = new Set([
  "exe",
  "com",
  "bat",
  "cmd",
  "sh",
  "js",
  "mjs",
  "cjs",
  "html",
  "htm",
  "php",
  "phar",
  "svg",
]);

export const LMS_ASSIGNMENT_MAX_FILE_SIZE = 50 * 1024 * 1024;

export type ValidatedLmsFile = {
  originalName: string;
  extension: keyof typeof LMS_FILE_TYPES;
  mimeType: string;
  sizeBytes: number;
  bytes: Buffer;
};

export type StagedPrivateLmsFile = {
  storageKey: string;
  tempPath: string;
  finalPath: string;
};

export class LmsFileValidationError extends Error {
  constructor(
    public readonly code:
      | "EMPTY"
      | "TOO_LARGE"
      | "NAME_TOO_LONG"
      | "INVALID_NAME"
      | "UNSUPPORTED_EXTENSION"
      | "MIME_MISMATCH",
  ) {
    super(code);
  }
}

export async function validateLmsAssignmentFile(
  file: File,
): Promise<ValidatedLmsFile> {
  const originalName = basename(file.name).trim();
  if (!file.size) throw new LmsFileValidationError("EMPTY");
  if (file.size > LMS_ASSIGNMENT_MAX_FILE_SIZE) {
    throw new LmsFileValidationError("TOO_LARGE");
  }
  if (!originalName || originalName.length > 255) {
    throw new LmsFileValidationError("NAME_TOO_LONG");
  }
  if (
    originalName !== file.name ||
    file.name.includes("/") ||
    file.name.includes("\\") ||
    file.name.includes("\0")
  ) {
    throw new LmsFileValidationError("INVALID_NAME");
  }

  const extension = extname(originalName).toLowerCase();
  if (!(extension in LMS_FILE_TYPES)) {
    throw new LmsFileValidationError("UNSUPPORTED_EXTENSION");
  }
  const nameParts = originalName.toLowerCase().split(".");
  if (
    nameParts
      .slice(1, -1)
      .some((part) => DANGEROUS_EXTENSION_PARTS.has(part))
  ) {
    throw new LmsFileValidationError("INVALID_NAME");
  }
  const allowedMimes = LMS_FILE_TYPES[extension as keyof typeof LMS_FILE_TYPES];
  if (!(allowedMimes as readonly string[]).includes(file.type)) {
    throw new LmsFileValidationError("MIME_MISMATCH");
  }

  return {
    originalName,
    extension: extension as keyof typeof LMS_FILE_TYPES,
    mimeType: file.type,
    sizeBytes: file.size,
    bytes: Buffer.from(await file.arrayBuffer()),
  };
}

export async function stagePrivateLmsFile(
  file: ValidatedLmsFile,
  category: "task-files" | "submission-revisions",
): Promise<StagedPrivateLmsFile> {
  const opaqueName = `${randomUUID()}${file.extension}`;
  const storageKey = `${category}/${opaqueName}`;
  const tempDir = privateLmsStoragePath(".tmp");
  const finalDir = privateLmsStoragePath(category);
  await Promise.all([
    mkdir(tempDir, { recursive: true }),
    mkdir(finalDir, { recursive: true }),
  ]);
  const tempPath = join(tempDir, `${randomUUID()}.part`);
  const finalPath = join(finalDir, opaqueName);
  await writeFile(tempPath, file.bytes, { flag: "wx" });
  return { storageKey, tempPath, finalPath };
}

export async function finalizeStagedPrivateLmsFile(
  staged: StagedPrivateLmsFile,
): Promise<void> {
  await rename(staged.tempPath, staged.finalPath);
}

export async function cleanupPrivateLmsFile(path: string | null): Promise<void> {
  if (!path) return;
  await unlink(path).catch(() => undefined);
}

export type QuarantinedPrivateLmsFile = {
  originalPath: string;
  quarantinePath: string;
};

export async function quarantinePrivateLmsFile(
  originalPath: string,
): Promise<QuarantinedPrivateLmsFile> {
  const quarantineDir = privateLmsStoragePath(".trash");
  await mkdir(quarantineDir, { recursive: true });
  const quarantinePath = join(quarantineDir, randomUUID());
  await rename(originalPath, quarantinePath);
  return { originalPath, quarantinePath };
}

export async function restoreQuarantinedPrivateLmsFile(
  file: QuarantinedPrivateLmsFile,
): Promise<void> {
  await rename(file.quarantinePath, file.originalPath);
}

export async function deleteQuarantinedPrivateLmsFile(
  file: QuarantinedPrivateLmsFile,
): Promise<void> {
  await unlink(file.quarantinePath);
}

export function resolvePrivateLmsStorageKey(storageKey: string): string | null {
  if (
    !storageKey ||
    storageKey.startsWith("/") ||
    storageKey.includes("\\") ||
    storageKey.split("/").some((segment) => !segment || segment === "..")
  ) {
    return null;
  }
  return resolvePrivateLmsFile(privateLmsStoragePath(), storageKey);
}

export function resolvePrivateLmsFile(baseDir: string, filename: string): string | null {
  const resolved = normalize(join(baseDir, filename));
  const normalizedBase = normalize(baseDir);
  if (resolved !== normalizedBase && !resolved.startsWith(`${normalizedBase}${sep}`)) {
    return null;
  }
  return resolved;
}

export function getMimeType(filename: string): string {
  const ext = extname(filename).toLowerCase();
  const mimeMap: Record<string, string> = {
    ".pdf": "application/pdf",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xls": "application/vnd.ms-excel",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".ppt": "application/vnd.ms-powerpoint",
    ".pptx": "application/vnd.ms-powerpoint",
    ".zip": "application/zip",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".gif": "image/gif",
    ".webp": "image/webp",
  };
  return mimeMap[ext] ?? "application/octet-stream";
}

export function privateFileResponse(
  buffer: Buffer,
  filename: string,
  mimeType?: string | null,
): NextResponse {
  const safeFallback = `download${extname(filename).toLowerCase()}`;
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": mimeType || getMimeType(filename),
      "Content-Disposition": `attachment; filename="${safeFallback}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
