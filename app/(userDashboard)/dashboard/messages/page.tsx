import { getChatSessions } from "@/data-layer/lms/chat/getChatSessions";
import { requireAuth } from "@/utils/authGuard";
import { ChatSessionCard } from "@/features/lms/chat/ChatSessionCard";
import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فرتاک | گفت‌وگوها" };

export default async function StudentMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const requestedPage = Number.parseInt((await searchParams).page ?? "1", 10);
  const page = Number.isFinite(requestedPage) ? Math.max(1, requestedPage) : 1;
  const session = await requireAuth();
  const rows =
    session.role === "user"
      ? await getChatSessions({ page, pageSize: 21 })
      : [];
  const hasNext = rows.length > 20;
  const sessions = rows.slice(0, 20);

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">گفت‌وگوها</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          گفت‌وگوهای فعال و قبلی شما با منتورهای هر دوره
        </p>
      </div>
      {sessions.length === 0 ? (
        <div className="rounded-xl border py-12 text-center text-sm text-muted-foreground">
          هنوز گفت‌وگویی برای شما ایجاد نشده است.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {sessions.map((chat) => (
            <ChatSessionCard
              key={chat.id}
              session={chat}
              href={`/dashboard/messages/${chat.id}`}
            />
          ))}
          <nav aria-label="صفحه‌بندی گفت‌وگوها" className="mt-3 flex justify-between">
            <Button asChild variant="outline" disabled={page === 1}>
              <Link
                href={`/dashboard/messages?page=${page - 1}`}
                aria-disabled={page === 1}
                tabIndex={page === 1 ? -1 : undefined}
              >
                صفحه قبل
              </Link>
            </Button>
            {hasNext && (
              <Button asChild variant="outline">
                <Link href={`/dashboard/messages?page=${page + 1}`}>صفحه بعد</Link>
              </Button>
            )}
          </nav>
        </div>
      )}
    </div>
  );
}
