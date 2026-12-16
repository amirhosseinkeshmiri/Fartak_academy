"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";
import {
  validateRequiredText,
  type AdminMutationResult,
} from "@/lib/adminMutation";
import {
  parseAdminPagination,
  toAdminPaginatedResult,
  type AdminPaginatedResult,
} from "@/lib/adminPagination";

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
export async function adminGetAllPosts(
  page?: string | number,
): Promise<AdminPaginatedResult<Omit<AdminBlogPost, "content">>> {
  await requireAdmin();
  const pagination = parseAdminPagination(page);
  const [rowsResult, countResult] = await Promise.all([
    db.query<Omit<AdminBlogPost, "content">>(
      `
      SELECT id, title, excerpt, category, image, status, created_at
      FROM blog_posts
      ORDER BY created_at DESC, id DESC
      LIMIT $1 OFFSET $2
      `,
      [pagination.pageSize, pagination.offset],
    ),
    db.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM blog_posts`,
    ),
  ]);
  return toAdminPaginatedResult(
    rowsResult.rows,
    countResult.rows[0].total,
    pagination,
  );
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
}): Promise<AdminMutationResult> {
  await requireAdmin();
  const titleError = validateRequiredText(data.title, {
    label: "عنوان مقاله",
    min: 2,
    max: 250,
  });
  const contentError = validateRequiredText(data.content, {
    label: "متن مقاله",
    min: 2,
    max: 200_000,
  });
  if (
    titleError ||
    contentError ||
    !["draft", "published"].includes(data.status || "published")
  ) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: titleError ?? contentError ?? "وضعیت مقاله معتبر نیست.",
      fieldErrors: {
        ...(titleError ? { title: [titleError] } : {}),
        ...(contentError ? { content: [contentError] } : {}),
      },
    };
  }
  try {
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
    return { success: true, message: "مقاله با موفقیت ایجاد شد." };
  } catch (error) {
    console.error(
      "admin_blog_post_create_failed",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "ایجاد مقاله انجام نشد.",
    };
  }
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
): Promise<AdminMutationResult> {
  await requireAdmin();
  const postId = Number(id);
  const titleError = validateRequiredText(data.title, {
    label: "عنوان مقاله",
    min: 2,
    max: 250,
  });
  const contentError = validateRequiredText(data.content, {
    label: "متن مقاله",
    min: 2,
    max: 200_000,
  });
  if (
    !Number.isSafeInteger(postId) ||
    postId <= 0 ||
    titleError ||
    contentError ||
    !["draft", "published"].includes(data.status || "published")
  ) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: titleError ?? contentError ?? "اطلاعات مقاله معتبر نیست.",
    };
  }
  const updated = await db.query(
    `
    UPDATE blog_posts
    SET title = $2, excerpt = $3, content = $4, category = $5,
        image = $6, status = $7, updated_at = NOW()
    WHERE id = $1
    RETURNING id
    `,
    [
      postId,
      data.title,
      data.excerpt ?? "",
      data.content,
      data.category ?? "",
      nullify(data.image),
      data.status || "published",
    ]
  );
  if (!updated.rows[0]) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "مقاله موردنظر یافت نشد.",
    };
  }
  revalidatePath("/admin/blog");
  revalidatePath("/blog");
  revalidatePath(`/blog/${id}`);
  return { success: true, message: "مقاله با موفقیت ویرایش شد." };
}

export async function adminDeletePost(id: string): Promise<AdminMutationResult> {
  await requireAdmin();
  const postId = Number(id);
  if (!Number.isSafeInteger(postId) || postId <= 0) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "شناسه مقاله معتبر نیست.",
    };
  }
  try {
    const deleted = await db.query(
      `DELETE FROM blog_posts WHERE id = $1 RETURNING id`,
      [postId],
    );
    if (!deleted.rows[0]) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "مقاله موردنظر یافت نشد.",
      };
    }
    revalidatePath("/admin/blog");
    revalidatePath("/blog");
    return { success: true, message: "مقاله با موفقیت حذف شد." };
  } catch (error) {
    console.error(
      "admin_blog_post_delete_failed",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "حذف مقاله انجام نشد. لطفاً دوباره تلاش کنید.",
    };
  }
}

export async function adminDeletePostAction(
  id: string,
  _previousState: AdminMutationResult,
  _formData: FormData,
): Promise<AdminMutationResult> {
  void _previousState;
  void _formData;
  return adminDeletePost(id);
}

// ---------------------------------------------------------------------------
// Reviews moderation
// ---------------------------------------------------------------------------
export async function adminGetAllReviews(
  status?: string,
  page?: string | number,
): Promise<AdminPaginatedResult<AdminBlogReview>> {
  await requireAdmin();
  const pagination = parseAdminPagination(page);
  const filter = status && status !== "all" ? `WHERE r.status = $1` : "";
  const filterParams = status && status !== "all" ? [status] : [];
  const limitIndex = filterParams.length + 1;
  const offsetIndex = filterParams.length + 2;
  const [rowsResult, countResult] = await Promise.all([
    db.query<AdminBlogReview>(
      `
      SELECT r.id, r.post_id, p.title AS post_title, r.name, r.rating,
             r.comment, r.status, r.created_at
      FROM blog_reviews r
      JOIN blog_posts p ON p.id = r.post_id
      ${filter}
      ORDER BY r.created_at DESC, r.id DESC
      LIMIT $${limitIndex} OFFSET $${offsetIndex}
      `,
      [...filterParams, pagination.pageSize, pagination.offset],
    ),
    db.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM blog_reviews r ${filter}`,
      filterParams,
    ),
  ]);
  return toAdminPaginatedResult(
    rowsResult.rows,
    countResult.rows[0].total,
    pagination,
  );
}

export async function adminSetReviewStatus(
  id: string,
  status: "approved" | "rejected" | "pending",
): Promise<AdminMutationResult> {
  await requireAdmin();
  const reviewId = Number(id);
  if (
    !Number.isSafeInteger(reviewId) ||
    reviewId <= 0 ||
    !["approved", "rejected", "pending"].includes(status)
  ) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "شناسه نظر معتبر نیست.",
    };
  }
  const postRow = await db.query(
    `UPDATE blog_reviews
        SET status = $2
      WHERE id = $1
      RETURNING post_id`,
    [reviewId, status],
  );
  if (!postRow.rows[0]) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "نظر موردنظر یافت نشد.",
    };
  }
  revalidatePath("/admin/blog/reviews");
  const postId = postRow.rows[0]?.post_id;
  if (postId) revalidatePath(`/blog/${postId}`);
  return { success: true, message: "وضعیت نظر به‌روزرسانی شد." };
}

export async function adminDeleteReview(id: string): Promise<AdminMutationResult> {
  await requireAdmin();
  const reviewId = Number(id);
  if (!Number.isSafeInteger(reviewId) || reviewId <= 0) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "شناسه نظر معتبر نیست.",
    };
  }
  const postRow = await db.query(
    `DELETE FROM blog_reviews WHERE id = $1 RETURNING post_id`,
    [reviewId],
  );
  if (!postRow.rows[0]) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "نظر موردنظر یافت نشد.",
    };
  }
  revalidatePath("/admin/blog/reviews");
  const postId = postRow.rows[0]?.post_id;
  if (postId) revalidatePath(`/blog/${postId}`);
  return { success: true, message: "نظر با موفقیت حذف شد." };
}

export async function adminSetReviewStatusAction(
  id: string,
  status: "approved" | "rejected" | "pending",
  _formData: FormData,
): Promise<void> {
  void _formData;
  await adminSetReviewStatus(id, status);
}

export async function adminDeleteReviewAction(
  id: string,
  _formData: FormData,
): Promise<void> {
  void _formData;
  await adminDeleteReview(id);
}
