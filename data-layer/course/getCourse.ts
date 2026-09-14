"use server";

import { db } from "@/utils/db";
import { cache } from "react";
import { courseType } from "@/features/courses/types/course";

export type GetCourseResult = {
  coursesdata?: courseType;
  error?: string;
  status: number;
};

export const getCourse = cache(async (href: string): Promise<GetCourseResult> => {
  try {
    const result = await db.query<courseType>(
      `
      SELECT
        id, title, title_en, description, teacher,
        thumbnail_url AS image, price::float8 AS price, status,
        COALESCE(
          to_jsonb(courses)->>'commercial_status',
          'in_progress'
        ) AS commercial_status,
        created_at,
        display_course_date::text AS display_course_date,
        display_student_count::int AS students,
        duration::int AS duration, href, sign_href, spot_license
      FROM courses
      WHERE href = $1
        AND is_listed = TRUE
      LIMIT 1
      `,
      [href]
    );

    const coursedata = result.rows[0];

    if (!coursedata) {
      return { error: "course not found", status: 404 };
    }

    return { coursesdata: coursedata, status: 200 };
  } catch (error: unknown) {
    return {
      error: error instanceof Error ? error.message : "Unknown error",
      status: 500,
    };
  }
});
