import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import React from "react";
import { getPublishedPosts } from "@/data-layer/blog/posts";
import { BlogImage } from "@/components/BlogImage";
import { toShamsi } from "@/helper/toShamsi";

export const dynamic = "force-dynamic";

async function page() {
  const blogPosts = await getPublishedPosts();

  return (
    <main className="container mx-auto pt-30 px-4 py-12">
      <h2 className="text-3xl font-bold text-center mb-12">آرشیو بلاگ</h2>

      {blogPosts.length === 0 ? (
        <p className="text-center text-muted-foreground py-10">هنوز مقاله‌ای منتشر نشده است.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {blogPosts.map((post) => (
            <div
              key={post.id}
              className="bg-white dark:bg-slate-950 rounded-lg shadow hover:shadow-xl transition overflow-hidden"
            >
              <div className="relative w-full h-48">
                <BlogImage
                  src={post.image}
                  alt={post.title}
                  className="object-cover"
                  sizes="(max-width: 639px) calc(100vw - 2rem), (max-width: 767px) 608px, (max-width: 1023px) 352px, (max-width: 1279px) 309px, (max-width: 1535px) 395px, 480px"
                />
              </div>
              <div className="p-6">
                <span className="text-sm text-blue-600 font-medium">{post.category}</span>
                <h3 className="text-xl font-semibold mt-2 mb-3">{post.title}</h3>
                <p className="text-gray-600 dark:text-white mb-4">{post.excerpt}</p>
                <p className="text-gray-400 text-sm">{toShamsi(post.date)}</p>
                <Link href={`/blog/${post.id}`} className="mt-4 inline-block">
                  <Button>
                    ادامه مطلب <ChevronLeft className="-mt-0.5" />
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

export default page;
