import { getAllUsers } from "@/data-layer/admin/getAllUsers";
import { updateUserRoleAction } from "@/data-layer/admin/updateUserRole";
import { manualEnrollAction } from "@/data-layer/admin/manualEnroll";
import { adminGetAllCourses } from "@/data-layer/admin/adminCourses";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import type { Metadata } from "next";
import {
  AdminPage,
  AdminPageHeader,
  AdminStatusBadge,
  AdminTableContainer,
} from "@/features/admin/ui/AdminPage";
import {
  adminRoleLabel,
  canUseLegacyAdminToggle,
} from "@/lib/adminUserRoles";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک ادمین | کاربران" };

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; page?: string }>;
}) {
  const { search, page } = await searchParams;
  const currentPage = Number(page ?? 1);
  const { users, total } = await getAllUsers(search, currentPage, 20);
  const courses = await adminGetAllCourses();
  const totalPages = Math.ceil(total / 20);

  return (
    <AdminPage>
      <AdminPageHeader
        breadcrumbs={[{ label: "کاربران" }]}
        title="همه کاربران"
        description={`جست‌وجو و مشاهده اطلاعات ${total.toLocaleString("fa-IR")} کاربر فرتاک`}
      />

      <form method="GET" className="flex gap-2">
        <input
          name="search"
          defaultValue={search}
          placeholder="جستجو با شماره، نام..."
          className="border rounded-lg px-3 py-2 text-sm w-64 bg-background"
        />
        <Button type="submit" size="sm">جستجو</Button>
        {search && (
          <Link href="/admin/users">
            <Button type="button" variant="outline" size="sm">پاک کردن</Button>
          </Link>
        )}
      </form>

      <AdminTableContainer>
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="p-3 text-right">شماره</th>
              <th className="p-3 text-right">نام</th>
              <th className="p-3 text-right">شرکت</th>
              <th className="p-3 text-right">دوره‌ها</th>
              <th className="p-3 text-right">نقش</th>
              <th className="p-3 text-right">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-t hover:bg-muted/30 transition-colors">
                <td className="p-3 font-mono">{user.phone}</td>
                <td className="p-3">
                  {user.first_name || user.last_name
                    ? `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim()
                    : <span className="text-muted-foreground">—</span>}
                </td>
                <td className="p-3">{user.company_name ?? <span className="text-muted-foreground">—</span>}</td>
                <td className="p-3">{user.enrolled_courses}</td>
                <td className="p-3">
                  <AdminStatusBadge status={`role-${user.role}`}>
                    {adminRoleLabel(user.role)}
                  </AdminStatusBadge>
                </td>
                <td className="p-3">
                  <div className="flex gap-2 flex-wrap">
                    <Link href={`/admin/users/${user.id}`}>
                      <Button type="button" size="sm" variant="outline">
                        جزئیات
                      </Button>
                    </Link>
                    {canUseLegacyAdminToggle(user.role) ? (
                      <form action={updateUserRoleAction.bind(null, user.id, user.role === "admin" ? "user" : "admin")}>
                        <Button
                          type="submit"
                          size="sm"
                          variant={user.role === "admin" ? "destructive" : "outline"}
                        >
                          {user.role === "admin" ? "حذف دسترسی مدیریت" : "افزودن دسترسی مدیریت"}
                        </Button>
                      </form>
                    ) : (
                      <span
                        className="inline-flex min-h-9 items-center rounded-md border border-amber-300 bg-amber-50 px-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200"
                        title="برای جلوگیری از حذف ناخواسته نقش عملیاتی، تغییر این نقش در این مرحله غیرفعال است."
                      >
                        تغییر نقش پس از تکمیل مدیریت نقش‌ها
                      </span>
                    )}

                    {courses.length > 0 && (
                      <details className="relative">
                        <summary className="cursor-pointer">
                          <Button type="button" size="sm" variant="outline" asChild>
                            <span>ثبت‌نام دستی</span>
                          </Button>
                        </summary>
                        <div className="absolute z-10 mt-1 bg-background border rounded-lg p-2 shadow-lg min-w-48 flex flex-col gap-1">
                          {courses.map((course) => (
                            <form
                              key={course.id}
                              action={manualEnrollAction.bind(null, user.id, course.id)}
                            >
                              <button
                                type="submit"
                                className="w-full text-right text-sm px-2 py-1 hover:bg-muted rounded"
                              >
                                {course.title}
                              </button>
                            </form>
                          ))}
                        </div>
                      </details>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableContainer>

      {totalPages > 1 && (
        <div className="flex gap-2 justify-center">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <Link key={p} href={`/admin/users?page=${p}${search ? `&search=${search}` : ""}`}>
              <Button
                size="sm"
                variant={p === currentPage ? "default" : "outline"}
              >
                {p}
              </Button>
            </Link>
          ))}
        </div>
      )}
    </AdminPage>
  );
}
