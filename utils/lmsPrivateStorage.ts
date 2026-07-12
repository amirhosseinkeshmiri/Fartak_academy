import { join, normalize, sep, extname } from "path";
import { NextResponse } from "next/server";

const DEFAULT_PRIVATE_ROOT = join(process.cwd(), "private-storage");

export function privateStorageRoot(): string {
  return process.env.FARTAK_PRIVATE_STORAGE_DIR || DEFAULT_PRIVATE_ROOT;
}

export function privateLmsStoragePath(...segments: string[]): string {
  return join(privateStorageRoot(), "lms", ...segments);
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

export function privateFileResponse(buffer: Buffer, filename: string): NextResponse {
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": getMimeType(filename),
      "Content-Disposition": `attachment; filename="${encodeURIComponent(filename)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
