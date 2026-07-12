"use server";

import { cache } from "react";
import { db } from "@/utils/db";

export type LmsTask = {
  id: string;
  chapter_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  max_score: number;
  created_at: string;
};

export const getTasksForChapter = cache(async (chapterId: string): Promise<LmsTask[]> => {
  const r = await db.query<LmsTask>(
    `SELECT id, chapter_id, title, description, due_date::text, max_score, created_at::text
       FROM lms_tasks
      WHERE chapter_id = $1
      ORDER BY created_at ASC`,
    [chapterId]
  );
  return r.rows;
});
