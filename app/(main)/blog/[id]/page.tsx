import { getPostById, getApprovedReviews } from "@/data-layer/blog/posts";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ChevronRight, Star } from "lucide-react";
import { BlogImage } from "@/components/BlogImage";
import { ReviewForm } from "@/features/blog/ReviewForm";
import { toShamsi } from "@/helper/toShamsi";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const post = await getPostById(Number(id));
  if (!post) return { title: "مقاله یافت نشد | فرتاک" };
  return { title: `${post.title} | فرتاک` };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const postId = Number(id);
  const post = await getPostById(postId);

  if (!post) notFound();

  const reviews = await getApprovedReviews(postId);

  return (
    <main className="container mx-auto pt-30 px-4 py-12 max-w-3xl">
      <Link href="/blog">
        <Button variant="outline" className="mb-8 flex gap-2">
          <ChevronRight className="w-4 h-4" />
          بازگشت به بلاگ
        </Button>
      </Link>

      <div className="relative w-full h-64 mb-8 rounded-xl overflow-hidden">
        <BlogImage
          src={post.image}
          alt={post.title}
          className="object-cover"
          priority
          sizes="(max-width: 639px) calc(100vw - 2rem), (max-width: 767px) 608px, 736px"
        />
      </div>

      <span className="text-sm text-blue-600 font-medium">{post.category}</span>
      <h1 className="text-3xl font-bold mt-2 mb-2">{post.title}</h1>
      <p className="text-gray-400 text-sm mb-8">{toShamsi(post.date)}</p>

      <div className="prose prose-lg dark:prose-invert max-w-none leading-relaxed whitespace-pre-line">
        {post.content}
      </div>

      {/* نظرات کاربران */}
      <section className="mt-16 border-t pt-10">
        <h2 className="text-2xl font-bold mb-6">
          نظرات کاربران {reviews.length > 0 && `(${reviews.length})`}
        </h2>

        <div className="flex flex-col gap-4 mb-10">
          {reviews.length === 0 ? (
            <p className="text-muted-foreground">هنوز نظری ثبت نشده است. اولین نفر باشید!</p>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="rounded-xl border p-5">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-semibold">{r.name}</span>
                  <span className="text-xs text-gray-400">{toShamsi(r.date)}</span>
                </div>
                <div className="flex gap-0.5 mb-2" dir="ltr">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-4 h-4 ${
                        r.rating >= n ? "fill-yellow-400 text-yellow-400" : "text-gray-300"
                      }`}
                    />
                  ))}
                </div>
                <p className="text-gray-700 dark:text-gray-200 whitespace-pre-line">{r.comment}</p>
              </div>
            ))
          )}
        </div>

        <ReviewForm postId={postId} />
      </section>
    </main>
  );
}
