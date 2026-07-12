"use server";

import { db } from "@/utils/db";

export async function sendChatMessage(
  sessionId: string,
  senderId: string,
  content: string | null,
  fileUrl: string | null,
  fileName: string | null
): Promise<string> {
  if (!content && !fileUrl) {
    throw new Error("Message must have content or a file");
  }
  const r = await db.query<{ id: string }>(
    `INSERT INTO lms_chat_messages (session_id, sender_id, content, file_url, file_name)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [sessionId, senderId, content ?? null, fileUrl ?? null, fileName ?? null]
  );
  return r.rows[0].id;
}
