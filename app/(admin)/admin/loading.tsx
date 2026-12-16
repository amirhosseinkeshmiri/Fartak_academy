import { AdminCard, AdminPage } from "@/features/admin/ui/AdminPage";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdminLoading() {
  return (
    <AdminPage>
      <div aria-busy="true" aria-label="در حال بارگذاری صفحه مدیریت">
        <div className="border-b pb-5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-3 h-9 w-64 max-w-full" />
          <Skeleton className="mt-3 h-4 w-96 max-w-full" />
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <AdminCard key={index}>
              <Skeleton className="h-5 w-28" />
              <Skeleton className="mt-4 h-8 w-20" />
            </AdminCard>
          ))}
        </div>
      </div>
    </AdminPage>
  );
}
