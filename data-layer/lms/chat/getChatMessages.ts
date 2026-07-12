"use server";

import { db } from "@/utils/db";

export type ChatMessage = {
  id: string;
  session_id: string;
  sender_id: string;
  sender_name: string;
  content: string | null;
  file_url: string | null;
  file_name: string | null;
  is_read: boolean;
  created_at: string;
};

export async function getChatMessages(
  sessionId: string,
  opts: { since?: string; limit?: number } = {}
): Promise<ChatMessage[]> {
  const limit = Math.min(opts.limit ?? 100, 200);
  const params: (string | number)[] = [sessionId, limit];

  const sinceClause = opts.since
    ? (() => { params.push(opts.since!); return `AND m.created_at > $${params.length}`; })()
    : "";

  const r = await db.query<ChatMessage>(
    `SELECT
       m.id, m.session_id, m.sender_id,
       COALESCE(ui.first_name || ' ' || ui.last_name, u.phone) AS sender_name,
       m.content, m.file_url, m.file_name, m.is_read, m.created_at::text
     FROM lms_chat_messages m
     JOIN users       u  ON u.id       = m.sender_id::uuid
LEFT JOIN users_info  ui ON ui.user_id = m.sender_id::uuid
    WHERE m.session_id = $1
      ${sinceClause}
    ORDER BY m.created_at ASC
    LIMIT $2`,
    params
  );
  return r.rows;
}
