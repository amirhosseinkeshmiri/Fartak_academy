import { NextRequest, NextResponse } from "next/server";
import { writeFile, unlink, mkdir } from "fs/promises";
import { join, extname, basename } from "path";
import { requireAdmin } from "@/utils/authGuard";
import { db } from "@/utils/db";
import { privateLmsStoragePath } from "@/utils/lmsPrivateStorage";

const FILES_DIR         = privateLmsStoragePath("files");
const VALID_URL_PREFIX  = "/lms/files/";
const MAX_SIZE          = 50 * 1024 * 1024; // 50 MB
const ALLOWED_MIME      = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/zip",
  "image/jpeg", "image/png", "image/webp",
];

function sanitiseName(name: string): string {
  return name.replace(/[^a-z0-9._-]/gi, "_").toLowerCase();
}

// GET /api/lms/admin/chapters/[chapterId]/files — list files for a chapter
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ chapterId: string }> }
) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { chapterId } = await params;

  const result = await db.query(
    `SELECT id, name, url, mime_type, size_bytes, uploaded_at
       FROM lms_chapter_files
      WHERE chapter_id = $1
      ORDER BY uploaded_at DESC`,
    [chapterId]
  );

  return NextResponse.json({ files: result.rows });
}

// POST /api/lms/admin/chapters/[chapterId]/files — upload a file
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ chapterId: string }> }
) {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { chapterId } = await params;

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  if (!file) return NextResponse.json({ error: "فایلی ارسال نشده" }, { status: 400 });

  if (!ALLOWED_MIME.includes(file.type)) {
    return NextResponse.json({ error: "نوع فایل مجاز نیست" }, { status: 400 });
  }
  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: "حجم فایل بیشتر از ۵۰ مگابایت است" }, { status: 400 });
  }

  const ext      = extname(file.name) || ".bin";
  const base     = sanitiseName(basename(file.name, ext));
  const filename = `${chapterId}_${Date.now()}_${base}${ext}`;

  await mkdir(FILES_DIR, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(join(FILES_DIR, filename), buffer);

  const url = `${VALID_URL_PREFIX}${filename}`;
  const result = await db.query<{ id: string }>(
    `INSERT INTO lms_chapter_files (chapter_id, name, url, mime_type, size_bytes, uploaded_by)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [chapterId, file.name, url, file.type, file.size, session.user_id]
  );

  return NextResponse.json({ id: result.rows[0].id, name: file.name, url });
}

// DELETE /api/lms/admin/chapters/[chapterId]/files?fileId=<uuid>
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ chapterId: string }> }
) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { chapterId } = await params;
  const fileId = req.nextUrl.searchParams.get("fileId");
  if (!fileId) return NextResponse.json({ error: "fileId required" }, { status: 400 });

  const row = await db.query<{ url: string }>(
    `DELETE FROM lms_chapter_files WHERE id = $1 AND chapter_id = $2 RETURNING url`,
    [fileId, chapterId]
  );
  if (!row.rows[0]) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const filePath = row.rows[0].url.replace(VALID_URL_PREFIX, "");
  if (!filePath.includes("/") && !filePath.includes("\\")) {
    try { await unlink(join(FILES_DIR, filePath)); } catch { /* already gone */ }
  }

  return NextResponse.json({ success: true });
}
