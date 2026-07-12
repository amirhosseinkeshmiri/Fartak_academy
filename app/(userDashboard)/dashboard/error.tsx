"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20">
      <h2 className="text-xl font-bold text-destructive">خطایی رخ داد</h2>
      <p className="text-muted-foreground text-sm">لطفاً دوباره تلاش کنید</p>
      <button
        onClick={reset}
        className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm"
      >
        تلاش مجدد
      </button>
    </div>
  );
}
