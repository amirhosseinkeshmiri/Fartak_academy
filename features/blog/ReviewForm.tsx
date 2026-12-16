"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Star } from "lucide-react";
import { submitReview } from "@/data-layer/blog/submitReview";

export function ReviewForm({ postId }: { postId: number }) {
  const [rating, setRating] = useState(5);
  const [hover, setHover] = useState(0);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isPending) return;
    const fd = new FormData(e.currentTarget);
    fd.set("postId", String(postId));
    fd.set("rating", String(rating));
    setError("");
    setIsPending(true);
    try {
      const res = await submitReview(fd);
      if (res.ok) {
        setDone(true);
      } else {
        setError(res.error ?? "خطا در ثبت نظر");
      }
    } catch {
      setError("ارسال نظر انجام نشد. دوباره تلاش کنید.");
    } finally {
      setIsPending(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-xl border p-6 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400">
        نظر شما ثبت شد و پس از تأیید نمایش داده می‌شود. سپاسگزاریم!
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-xl border p-6"
    >
      <h3 className="text-lg font-semibold">ثبت نظر</h3>

      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium">امتیاز شما</label>
        <div className="flex gap-1" dir="ltr">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              onMouseEnter={() => setHover(n)}
              onMouseLeave={() => setHover(0)}
              className="p-1"
              aria-label={`${n} ستاره`}
            >
              <Star
                className={`w-6 h-6 ${
                  (hover || rating) >= n
                    ? "fill-yellow-400 text-yellow-400"
                    : "text-gray-300"
                }`}
              />
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium">نام شما</label>
        <input
          name="name"
          type="text"
          required
          maxLength={120}
          className="border rounded-lg px-3 py-2 bg-background text-sm"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium">نظر شما</label>
        <textarea
          name="comment"
          rows={4}
          required
          maxLength={2000}
          className="border rounded-lg px-3 py-2 bg-background text-sm resize-none"
        />
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      <div>
        <Button type="submit" disabled={isPending}>
          {isPending ? "در حال ارسال..." : "ارسال نظر"}
        </Button>
      </div>
    </form>
  );
}
