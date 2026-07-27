export const ADMIN_PAGE_SIZE = 25;

export type AdminPagination = {
  page: number;
  pageSize: number;
  offset: number;
};

export type AdminPaginatedResult<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export function parseAdminPagination(
  pageValue: string | number | undefined,
  pageSize = ADMIN_PAGE_SIZE,
): AdminPagination {
  const parsedPage =
    typeof pageValue === "number" ? pageValue : Number(pageValue ?? 1);
  const page =
    Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const safePageSize =
    Number.isSafeInteger(pageSize) && pageSize > 0
      ? Math.min(pageSize, 100)
      : ADMIN_PAGE_SIZE;

  return {
    page,
    pageSize: safePageSize,
    offset: (page - 1) * safePageSize,
  };
}

export function toAdminPaginatedResult<T>(
  items: T[],
  total: number,
  pagination: AdminPagination,
): AdminPaginatedResult<T> {
  return {
    items,
    total,
    page: pagination.page,
    pageSize: pagination.pageSize,
    totalPages: Math.ceil(total / pagination.pageSize),
  };
}
