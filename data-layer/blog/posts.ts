"use server";

import { db } from "@/utils/db";
import { cache } from "react";

export type BlogPost = {
  id: number;
  title: string;
  excerpt: string;
  content: string;
  date: string; // Gregorian ISO string from created_at; format with toShamsi at render time
  category: string;
  image: string;
};

export type BlogReview = {
  id: number;
  name: string;
  rating: number;
  comment: string;
  date: string;
};

// Public list — only published posts, newest first.
export const getPublishedPosts = cache(async (): Promise<BlogPost[]> => {
  const result = await db.query(
    `
    SELECT id, title, excerpt, content, category, image,
           created_at AS date
    FROM blog_posts
    WHERE status = 'published'
    ORDER BY created_at DESC
    `
  );
  return result.rows as BlogPost[];
});

// Public single post — only when published.
export const getPostById = cache(
  async (id: number): Promise<BlogPost | undefined> => {
    if (!Number.isFinite(id)) return undefined;
    const result = await db.query(
      `
      SELECT id, title, excerpt, content, category, image,
             created_at AS date
      FROM blog_posts
      WHERE id = $1 AND status = 'published'
      `,
      [id]
    );
    return (result.rows[0] as BlogPost) ?? undefined;
  }
);

// Approved reviews for a post, newest first.
export const getApprovedReviews = cache(
  async (postId: number): Promise<BlogReview[]> => {
    const result = await db.query(
      `
      SELECT id, name, rating, comment, created_at AS date
      FROM blog_reviews
      WHERE post_id = $1 AND status = 'approved'
      ORDER BY created_at DESC
      `,
      [postId]
    );
    return result.rows as BlogReview[];
  }
);
