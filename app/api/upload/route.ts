import { NextRequest, NextResponse } from "next/server";
import { writeFile, unlink, mkdir } from "fs/promises";
import { join } from "path";
import { randomUUID } from "crypto";
import { requireAdmin } from "@/utils/authGuard";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);
const MIME_EXTENSIONS: Record<string, Set<string>> = {
  "image/jpeg": new Set(["jpg", "jpeg"]),
  "image/png": new Set(["png"]),
  "image/webp": new Set(["webp"]),
};
const MAX_SIZE = 5 * 1024 * 1024; // 5 MB
const COURSES_DIR     = join(process.cwd(), "public", "images", "courses");
const SIGNS_DIR       = join(process.cwd(), "public", "images", "courses", "signs");
const BLOG_DIR        = join(process.cwd(), "public", "images", "blog");
const LMS_COURSES_DIR = join(process.cwd(), "public", "images", "lms", "courses");
const VALID_URL_PREFIX          = "/images/courses/";
const VALID_SIGN_URL_PREFIX     = "/images/courses/signs/";
const VALID_BLOG_URL_PREFIX     = "/images/blog/";
const VALID_LMS_COURSE_PREFIX   = "/images/lms/courses/";

// Sanitise a course href so it is safe to use as a filename.
// Allows a-z, 0-9, hyphens, underscores — strips everything else.
function sanitiseHref(href: string): string {
  return href.replace(/[^a-z0-9_-]/gi, "").toLowerCase();
}

function getSafeExtension(file: File): string | null {
  const ext = file.name.includes(".")
    ? file.name.split(".").pop()?.toLowerCase() ?? ""
    : "";
  if (!ext || !ALLOWED_EXTENSIONS.has(ext)) return null;
  if (!MIME_EXTENSIONS[file.type]?.has(ext)) return null;
  return ext === "jpeg" ? "jpg" : ext;
}

function versionedFilename(base: string, ext: string): string {
  const safeBase = sanitiseHref(base) || "image";
  return `${safeBase}-${randomUUID().slice(0, 8)}.${ext}`;
}

export async function POST(req: NextRequest) {
  await requireAdmin();

  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  // Optional: slug of the course being edited — produces deterministic filename.
  const rawHref = (formData.get("courseHref") as string | null)?.trim() ?? "";
  const courseHref = rawHref ? sanitiseHref(rawHref) : "";

  // Optional: existing thumbnail_url value — deleted after a successful write.
  const oldPath = (formData.get("oldPath") as string | null)?.trim() ?? "";

  if (!file) {
    return NextResponse.json({ error: "فایلی ارسال نشده" }, { status: 400 });
  }

  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json(
      { error: "فقط فرمت‌های JPG، PNG و WebP مجاز هستند" },
      { status: 400 }
    );
  }

  if (file.size > MAX_SIZE) {
    return NextResponse.json(
      { error: "حجم فایل نباید بیشتر از ۵ مگابایت باشد" },
      { status: 400 }
    );
  }

  const uploadType = (formData.get("uploadType") as string | null)?.trim() ?? "";
  const isSign      = uploadType === "sign";
  const isBlog      = uploadType === "blog";
  const isLmsCourse = uploadType === "lms-course";

  const ext = getSafeExtension(file);
  if (!ext) {
    return NextResponse.json({ error: "Invalid image file extension" }, { status: 400 });
  }

  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  // Blog post images live in their own directory under public/images/blog/.
  if (isBlog) {
    const filename = versionedFilename("blog", ext);
    await mkdir(BLOG_DIR, { recursive: true });
    await writeFile(join(BLOG_DIR, filename), buffer);

    // Delete the previous image only when safe to do so.
    if (oldPath.startsWith(VALID_BLOG_URL_PREFIX) && oldPath !== `${VALID_BLOG_URL_PREFIX}${filename}`) {
      const oldFilename = oldPath.slice(VALID_BLOG_URL_PREFIX.length);
      if (!oldFilename.includes("/") && !oldFilename.includes("\\")) {
        try { await unlink(join(BLOG_DIR, oldFilename)); } catch { /* already gone */ }
      }
    }

    return NextResponse.json({ url: `${VALID_BLOG_URL_PREFIX}${filename}` });
  }

  // LMS course banners live under public/images/lms/courses/.
  if (isLmsCourse) {
    const filename = versionedFilename(courseHref || "lms-course", ext);
    await mkdir(LMS_COURSES_DIR, { recursive: true });
    await writeFile(join(LMS_COURSES_DIR, filename), buffer);

    if (oldPath.startsWith(VALID_LMS_COURSE_PREFIX) && oldPath !== `${VALID_LMS_COURSE_PREFIX}${filename}`) {
      const oldFilename = oldPath.slice(VALID_LMS_COURSE_PREFIX.length);
      if (!oldFilename.includes("/") && !oldFilename.includes("\\")) {
        try { await unlink(join(LMS_COURSES_DIR, oldFilename)); } catch { /* already gone */ }
      }
    }

    return NextResponse.json({ url: `${VALID_LMS_COURSE_PREFIX}${filename}` });
  }

  // WARNING: Writing to process.cwd()/public/ is ephemeral in Docker/Coolify —
  // files are lost on container restart. For permanent storage use a mounted volume or S3.
  if (isSign) {
    // Signs are teacher-specific: preserve the original filename so the same sign
    // can be reused across multiple courses without re-uploading.
    const baseName = file.name.includes(".")
      ? file.name.split(".").slice(0, -1).join(".")
      : file.name;
    const sanitizedBase = sanitiseHref(baseName) || `sign_${Date.now()}`;
    const signFilename = versionedFilename(sanitizedBase || "sign", ext);

    await mkdir(SIGNS_DIR, { recursive: true });
    await writeFile(join(SIGNS_DIR, signFilename), buffer);

    // Delete the previous sign only if it was a different uploaded file (URL path format).
    if (oldPath.startsWith(VALID_SIGN_URL_PREFIX) && oldPath !== `${VALID_SIGN_URL_PREFIX}${signFilename}`) {
      const oldFilename = oldPath.slice(VALID_SIGN_URL_PREFIX.length);
      if (!oldFilename.includes("/") && !oldFilename.includes("\\")) {
        try { await unlink(join(SIGNS_DIR, oldFilename)); } catch { /* already gone */ }
      }
    }

    return NextResponse.json({ url: `${VALID_SIGN_URL_PREFIX}${signFilename}` });
  }

  const filename = versionedFilename(courseHref || "course", ext);

  await mkdir(COURSES_DIR, { recursive: true });
  await writeFile(join(COURSES_DIR, filename), buffer);

  // Delete the previous thumbnail only when safe to do so.
  if (
    oldPath.startsWith(VALID_URL_PREFIX) &&
    oldPath !== `${VALID_URL_PREFIX}${filename}`
  ) {
    const oldFilename = oldPath.slice(VALID_URL_PREFIX.length);
    if (!oldFilename.includes("/") && !oldFilename.includes("\\")) {
      try {
        await unlink(join(COURSES_DIR, oldFilename));
      } catch {
        // File already gone or never existed — not an error.
      }
    }
  }

  return NextResponse.json({ url: `${VALID_URL_PREFIX}${filename}` });
}
