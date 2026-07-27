import Link from "next/link";
import { Button } from "@/components/ui/button";

type AdminPaginationProps = {
  page: number;
  totalPages: number;
  pathname: string;
  query?: Record<string, string | undefined>;
};

function pageHref(
  pathname: string,
  page: number,
  query: Record<string, string | undefined>,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, value);
  }
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return search ? `${pathname}?${search}` : pathname;
}

export function AdminPagination({
  page,
  totalPages,
  pathname,
  query = {},
}: AdminPaginationProps) {
  if (totalPages <= 1) return null;

  const displayedPage = Math.min(page, totalPages);
  const previousPage = page > totalPages ? totalPages : Math.max(1, page - 1);

  return (
    <nav
      className="flex items-center justify-center gap-2"
      aria-label="صفحه‌بندی"
    >
      {displayedPage > 1 ? (
        <Button asChild size="sm" variant="outline">
          <Link href={pageHref(pathname, previousPage, query)}>قبلی</Link>
        </Button>
      ) : (
        <Button size="sm" variant="outline" disabled>
          قبلی
        </Button>
      )}
      <span className="text-sm text-muted-foreground">
        صفحه {displayedPage.toLocaleString("fa-IR")} از{" "}
        {totalPages.toLocaleString("fa-IR")}
      </span>
      {displayedPage < totalPages ? (
        <Button asChild size="sm" variant="outline">
          <Link href={pageHref(pathname, displayedPage + 1, query)}>
            بعدی
          </Link>
        </Button>
      ) : (
        <Button size="sm" variant="outline" disabled>
          بعدی
        </Button>
      )}
    </nav>
  );
}
