import { adminGetPostById, adminUpdatePost } from "@/data-layer/admin/adminBlog";
import { BlogPostForm } from "@/features/admin/blog/BlogPostForm";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | ویرایش مقاله" };

export default async function EditPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const post = await adminGetPostById(id);
  if (!post) notFound();

  async function updateAction(formData: FormData) {
    "use server";
    const { id: postId } = await params;
    const result = await adminUpdatePost(postId, {
      title:    formData.get("title") as string,
      excerpt:  formData.get("excerpt") as string,
      content:  formData.get("content") as string,
      category: formData.get("category") as string,
      image:    formData.get("image") as string,
      status:   formData.get("status") as string,
    });
    if (!result.success) throw new Error(result.message);
    redirect("/admin/blog");
  }

  return (
    <BlogPostForm
      mode="edit"
      action={updateAction}
      initial={{
        title: post.title,
        excerpt: post.excerpt,
        content: post.content,
        category: post.category,
        image: post.image,
        status: post.status,
      }}
    />
  );
}
