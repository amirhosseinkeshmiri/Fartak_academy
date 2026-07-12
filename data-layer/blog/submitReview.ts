"use server";

import { db } from "@/utils/db";
import { getSession } from "@/data-layer/user/getSession";
import { revalidatePath } from "next/cache";

export type SubmitReviewResult = { ok: boolean; error?: string };

// Public action: anyone can submit a review. It is stored as `pending`
// and only becomes visible after an admin approves it.
export async function submitReview(formData: FormData): Promise<SubmitReviewResult> {
  const postId = Number(formData.get("postId"));
  const name = (formData.get("name") as string | null)?.trim() ?? "";
  const comment = (formData.get("comment") as string | null)?.trim() ?? "";
  const rating = Number(formData.get("rating"));

  if (!Number.isFinite(postId) || postId <= 0) {
    return { ok: false, error: "مقاله نامعتبر است" };
  }
  if (name.length < 2 || name.length > 120) {
    return { ok: false, error: "نام را وارد کنید" };
  }
  if (comment.length < 3 || comment.length > 2000) {
    return { ok: false, error: "متن نظر معتبر نیست" };
  }
  const safeRating = Number.isFinite(rating) && rating >= 1 && rating <= 5 ? Math.round(rating) : 5;

  // Ensure the target post exists and is published.
  const post = await db.query(
    `SELECT 1 FROM blog_posts WHERE id = $1 AND status = 'published'`,
    [postId]
  );
  if (post.rowCount === 0) {
    return { ok: false, error: "مقاله یافت نشد" };
  }

  const session = await getSession();

  await db.query(
    `
    INSERT INTO blog_reviews (post_id, user_id, name, rating, comment, status)
    VALUES ($1, $2, $3, $4, $5, 'pending')
    `,
    [postId, session?.user_id ?? null, name, safeRating, comment]
  );

  revalidatePath(`/blog/${postId}`);
  revalidatePath("/admin/blog/reviews");
  return { ok: true };
}
