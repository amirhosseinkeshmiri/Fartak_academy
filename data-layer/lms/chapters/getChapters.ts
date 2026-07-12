"use server";

import { db } from "@/utils/db";
import { cache } from "react";
import { LmsChapter } from "@/features/lms/chapters/types/chapter";

export type GetChaptersResult = {
  chapters: LmsChapter[];
  error?: string;
  status: number;
};

export const getChapters = cache(
  async (courseId: string): Promise<GetChaptersResult> => {
    try {
      const result = await db.query<LmsChapter>(
        `SELECT id, course_id, title, description, order_index, created_at, updated_at
           FROM lms_chapters
          WHERE course_id = $1
          ORDER BY order_index ASC, created_at ASC`,
        [courseId]
      );

      return { chapters: result.rows, status: 200 };
    } catch (error) {
      return {
        chapters: [],
        error: error instanceof Error ? error.message : "Unknown error",
        status: 500,
      };
    }
  }
);
