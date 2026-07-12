import { Skeleton } from "@/components/ui/skeleton";

export default function ToanaLoading() {
  return (
    <main className="bg-background">
      <section className="relative min-h-[690px] overflow-hidden bg-muted">
        <Skeleton className="absolute inset-0 h-full w-full rounded-none" />
        <div className="container relative z-10 mx-auto flex min-h-[640px] items-end px-4 pb-20 pt-32">
          <div className="w-full max-w-4xl space-y-6">
            <Skeleton className="h-10 w-48" />
            <Skeleton className="h-16 w-full max-w-3xl" />
            <Skeleton className="h-8 w-full max-w-2xl" />
            <div className="flex gap-3">
              <Skeleton className="h-11 w-36" />
              <Skeleton className="h-11 w-36" />
            </div>
          </div>
        </div>
      </section>

      <section className="relative z-20 -mt-14 px-4">
        <div className="container mx-auto rounded-md border bg-background shadow-lg">
          <div className="grid grid-cols-1 gap-0 md:grid-cols-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="px-5 py-5">
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container mx-auto grid grid-cols-1 gap-10 px-4 py-20 lg:grid-cols-2">
        <Skeleton className="h-32 w-full" />
        <div className="space-y-4">
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-11/12" />
          <Skeleton className="h-6 w-10/12" />
        </div>
      </section>
    </main>
  );
}
