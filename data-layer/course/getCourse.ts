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
    const result = await db.query(
      `SELECT get_course($1) AS data`,
      [href]
    );

    const coursedata = result.rows[0]?.data as courseType | undefined;

    if (!coursedata || Object.keys(coursedata).length === 0) {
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
