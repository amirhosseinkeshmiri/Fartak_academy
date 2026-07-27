import { adminCreatePost } from "@/data-layer/admin/adminBlog";
import { BlogPostForm } from "@/features/admin/blog/BlogPostForm";
import { redirect } from "next/navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | مقاله جدید" };

export default function NewPostPage() {
  async function createPostAction(formData: FormData) {
    "use server";
    const result = await adminCreatePost({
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

  return <BlogPostForm mode="new" action={createPostAction} />;
}
