"use server";

import { db } from "@/utils/db";

// Marks all messages in a session that were NOT sent by `readerId` as read.
export async function markChatRead(sessionId: string, readerId: string): Promise<void> {
  await db.query(
    `UPDATE lms_chat_messages
        SET is_read = true
      WHERE session_id = $1
        AND sender_id != $2
        AND is_read = false`,
    [sessionId, readerId]
  );
}
