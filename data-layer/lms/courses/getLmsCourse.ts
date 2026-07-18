"use server";

import { db } from "@/utils/db";
import { cache } from "react";
import { LmsCourse } from "@/features/lms/courses/types/lmsCourse";

export type GetLmsCourseResult = {
  course?: LmsCourse;
  error?: string;
  status: number;
};

export const getLmsCourse = cache(
  async (slug: string): Promise<GetLmsCourseResult> => {
    try {
      const result = await db.query<LmsCourse>(
        `SELECT id, slug, title, title_en, description, image, status, price::float8 AS price,
                instructor_name, instructor_bio, created_at, updated_at
           FROM lms_courses
          WHERE slug = $1
          LIMIT 1`,
        [slug]
      );

      const course = result.rows[0];
      if (!course) return { error: "course not found", status: 404 };

      return { course, status: 200 };
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : "Unknown error",
        status: 500,
      };
    }
  }
);
