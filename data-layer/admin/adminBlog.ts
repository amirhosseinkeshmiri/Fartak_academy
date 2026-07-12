"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";

export type AdminBlogPost = {
  id: number;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  image: string | null;
  status: string;
  created_at: string;
};

export type AdminBlogReview = {
  id: number;
  post_id: number;
  post_title: string;
  name: string;
  rating: number;
  comment: string;
  status: string;
  created_at: string;
};

// Returns null for empty/whitespace strings so they are stored as SQL NULL.
function nullify(value: string | null | undefined): string | null {
  if (!value || !value.trim()) return null;
  return value.trim();
}

// ---------------------------------------------------------------------------
// Posts
// ---------------------------------------------------------------------------
export async function adminGetAllPosts(): Promise<AdminBlogPost[]> {
  await requireAdmin();
  const result = await db.query(
    `
    SELECT id, title, excerpt, content, category, image, status, created_at
    FROM blog_posts
    ORDER BY created_at DESC
    `
  );
  return result.rows as AdminBlogPost[];
}

export async function adminGetPostById(id: string): Promise<AdminBlogPost | null> {
  await requireAdmin();
  const result = await db.query(
    `
    SELECT id, title, excerpt, content, category, image, status, created_at
    FROM blog_posts
    WHERE id = $1
    `,
    [id]
  );
  return (result.rows[0] as AdminBlogPost) ?? null;
}

export async function adminCreatePost(data: {
  title: string;
  excerpt: string;
  content: string;
  category: string;
  image: string;
  status: string;
}) {
  await requireAdmin();
  await db.query(
    `
    INSERT INTO blog_posts (title, excerpt, content, category, image, status)
    VALUES ($1, $2, $3, $4, $5, $6)
    `,
    [
      data.title,
      data.excerpt ?? "",
      data.content,
      data.category ?? "",
      nullify(data.image),
      data.status || "published",
    ]
  );
  revalidatePath("/admin/blog");
  revalidatePath("/blog");
}

export async function adminUpdatePost(
  id: string,
  data: {
    title: string;
    excerpt: string;
    content: string;
    category: string;
    image: string;
    status: string;
  }
) {
  await requireAdmin();
  await db.query(
    `
    UPDATE blog_posts
    SET title = $2, excerpt = $3, content = $4, category = $5,
        image = $6, status = $7, updated_at = NOW()
    WHERE id = $1
    `,
    [
      id,
      data.title,
      data.excerpt ?? "",
      data.content,
      data.category ?? "",
      nullify(data.image),
      data.status || "published",
    ]
  );
  revalidatePath("/admin/blog");
  revalidatePath("/blog");
  revalidatePath(`/blog/${id}`);
}

export async function adminDeletePost(id: string) {
  await requireAdmin();
  await db.query(`DELETE FROM blog_posts WHERE id = $1`, [id]); // reviews cascade
  revalidatePath("/admin/blog");
  revalidatePath("/blog");
}

// ---------------------------------------------------------------------------
// Reviews moderation
// ---------------------------------------------------------------------------
export async function adminGetAllReviews(status?: string): Promise<AdminBlogReview[]> {
  await requireAdmin();
  const filter = status && status !== "all" ? `WHERE r.status = $1` : "";
  const params = status && status !== "all" ? [status] : [];
  const result = await db.query(
    `
    SELECT r.id, r.post_id, p.title AS post_title, r.name, r.rating,
           r.comment, r.status, r.created_at
    FROM blog_reviews r
    JOIN blog_posts p ON p.id = r.post_id
    ${filter}
    ORDER BY r.created_at DESC
    `,
    params
  );
  return result.rows as AdminBlogReview[];
}

export async function adminSetReviewStatus(id: string, status: "approved" | "rejected" | "pending") {
  await requireAdmin();
  const postRow = await db.query(
    `UPDATE blog_reviews SET status = $2 WHERE id = $1 RETURNING post_id`,
    [id, status]
  );
  revalidatePath("/admin/blog/reviews");
  const postId = postRow.rows[0]?.post_id;
  if (postId) revalidatePath(`/blog/${postId}`);
}

export async function adminDeleteReview(id: string) {
  await requireAdmin();
  const postRow = await db.query(
    `DELETE FROM blog_reviews WHERE id = $1 RETURNING post_id`,
    [id]
  );
  revalidatePath("/admin/blog/reviews");
  const postId = postRow.rows[0]?.post_id;
  if (postId) revalidatePath(`/blog/${postId}`);
}
