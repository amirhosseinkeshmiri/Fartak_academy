"use client";

import { Button } from "@/components/ui/button";
import {
  AdminAlert,
  AdminPage,
  AdminPageHeader,
} from "@/features/admin/ui/AdminPage";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "مدیریت" }]}
        title="بارگذاری صفحه انجام نشد"
        description="اطلاعات این بخش در حال حاضر در دسترس نیست."
      />
      <AdminAlert tone="error">
        یک خطای موقت رخ داد. دوباره تلاش کنید و اگر مشکل ادامه داشت، با
        پشتیبانی فنی تماس بگیرید.
      </AdminAlert>
      <div>
        <Button type="button" onClick={reset}>
          تلاش دوباره
        </Button>
      </div>
    </AdminPage>
  );
}
