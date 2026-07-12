"use server";

import { cache } from "react";
import { db } from "@/utils/db";

export type PublicToanaCourse = {
  id: string;
  slug: string;
  title: string;
  title_en: string | null;
  description: string | null;
  image: string | null;
  price: string | number;
  instructor_name: string | null;
  instructor_bio: string | null;
  status: "published";
  program_key: "tavana";
  commerce_course_id: string | null;
  commerce_price: string | number | null;
};

export type PublicToanaSyllabusChapter = {
  id: string;
  title: string;
  description: string | null;
  order_index: number;
  lesson_count: number;
};

export type PublicToanaProgram = {
  course: PublicToanaCourse | null;
  syllabus: PublicToanaSyllabusChapter[];
};

export const getPublicToanaCourses = cache(
  async (): Promise<PublicToanaProgram> => {
    const courseResult = await db.query<PublicToanaCourse>(
      `SELECT lc.id, lc.slug, lc.title, lc.title_en, lc.description, lc.image,
            lc.price, lc.instructor_name, lc.instructor_bio, lc.status,
            lc.program_key, lc.commerce_course_id,
            commerce.price AS commerce_price
       FROM lms_courses lc
  LEFT JOIN courses commerce ON commerce.id = lc.commerce_course_id
      WHERE lc.program_key = 'tavana'
        AND lc.status = 'published'
      ORDER BY lc.created_at DESC
      LIMIT 1`,
    );

    const course = courseResult.rows[0] ?? null;
    if (!course) return { course: null, syllabus: [] };

    const syllabusResult = await db.query<PublicToanaSyllabusChapter>(
      `SELECT ch.id, ch.title, ch.description, ch.order_index,
            COUNT(l.id)::int AS lesson_count
       FROM lms_chapters ch
  LEFT JOIN lms_lessons l ON l.chapter_id = ch.id
      WHERE ch.course_id = $1
      GROUP BY ch.id, ch.title, ch.description, ch.order_index
      ORDER BY ch.order_index ASC, ch.created_at ASC`,
      [course.id],
    );

    return { course, syllabus: syllabusResult.rows };
  },
);
