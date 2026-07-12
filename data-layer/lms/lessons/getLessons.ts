"use server";

import { db } from "@/utils/db";
import { cache } from "react";
import { LmsLesson } from "@/features/lms/lessons/types/lesson";

export type GetLessonsResult = {
  lessons: LmsLesson[];
  error?: string;
  status: number;
};

export const getLessons = cache(
  async (chapterId: string): Promise<GetLessonsResult> => {
    try {
      const result = await db.query<LmsLesson>(
        `SELECT id, chapter_id, title, content, order_index, duration_min,
                created_at, updated_at
           FROM lms_lessons
          WHERE chapter_id = $1
          ORDER BY order_index ASC, created_at ASC`,
        [chapterId]
      );

      return { lessons: result.rows, status: 200 };
    } catch (error) {
      return {
        lessons: [],
        error: error instanceof Error ? error.message : "Unknown error",
        status: 500,
      };
    }
  }
);
