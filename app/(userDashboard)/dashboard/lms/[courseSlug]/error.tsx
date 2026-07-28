"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function LmsCourseError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[50vh] w-full max-w-xl flex-col items-center justify-center gap-4 rounded-2xl border bg-card p-6 text-center shadow-sm sm:p-10">
      <h1 className="text-xl font-bold">بارگذاری فضای دوره انجام نشد</h1>
      <p className="text-sm leading-7 text-muted-foreground">
        مشکلی موقت در دریافت اطلاعات دوره رخ داده است. دوباره تلاش کنید یا به
        دوره‌های آموزشی خود بازگردید.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" onClick={reset}>
          تلاش مجدد
        </Button>
        <Button asChild variant="outline">
          <Link href="/dashboard/lms">دوره‌های آموزشی من</Link>
        </Button>
      </div>
    </div>
  );
}
