import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { assertChatAccess } from "@/utils/lmsRbac";
import {
  privateFileResponse,
  privateLmsStoragePath,
  resolvePrivateLmsFile,
} from "@/utils/lmsPrivateStorage";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ sessionId: string; fileName: string }> }
) {
  try {
    const { sessionId, fileName } = await params;
    await assertChatAccess(sessionId);

    const baseDir = privateLmsStoragePath("chat", sessionId);
    const resolved = resolvePrivateLmsFile(baseDir, fileName);
    if (!resolved) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const buffer = await readFile(resolved);
    return privateFileResponse(buffer, fileName);
  } catch (error) {
    const message = error instanceof Error ? error.message : "File not found";
    const status = message.includes("Forbidden") ? 403 : message.includes("Unauthorized") ? 401 : 404;
    return NextResponse.json({ error: message }, { status });
  }
}
