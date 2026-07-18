"use server";

import { db } from "@/utils/db";
import { cache } from "react";
import { LmsCourseListItem } from "@/features/lms/courses/types/lmsCourse";

export type GetLmsCoursesResult = {
  courses: LmsCourseListItem[];
  total: number;
  error?: string;
  status: number;
};

export const getLmsCourses = cache(
  async (options: {
    status?: "published" | "draft" | "archived";
    limit?: number;
    offset?: number;
  } = {}): Promise<GetLmsCoursesResult> => {
    const { status = "published", limit = 20, offset = 0 } = options;
    try {
      const result = await db.query<LmsCourseListItem & { total_count: string }>(
        `SELECT id, slug, title, title_en, image, status, price::float8 AS price, instructor_name,
                COUNT(*) OVER () AS total_count
           FROM lms_courses
          WHERE status = $1
          ORDER BY created_at DESC
          LIMIT $2 OFFSET $3`,
        [status, limit, offset]
      );

      const total = result.rows[0] ? parseInt(result.rows[0].total_count, 10) : 0;
      const courses = result.rows.map(({ total_count: _tc, ...row }) => row as LmsCourseListItem);

      return { courses, total, status: 200 };
    } catch (error) {
      return {
        courses: [],
        total: 0,
        error: error instanceof Error ? error.message : "Unknown error",
        status: 500,
      };
    }
  }
);
