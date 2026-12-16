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
  submission_count: number;
};

export const getTasksForChapter = cache(async (chapterId: string): Promise<LmsTask[]> => {
  const r = await db.query<LmsTask>(
    `SELECT t.id, t.chapter_id, t.title, t.description, t.due_date::text,
            t.max_score, t.created_at::text,
            COUNT(s.id)::int AS submission_count
       FROM lms_tasks t
  LEFT JOIN lms_task_submissions s ON s.task_id = t.id
      WHERE t.chapter_id = $1
      GROUP BY t.id
      ORDER BY t.created_at ASC, t.id ASC`,
    [chapterId]
  );
  return r.rows;
});
