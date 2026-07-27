import { redirect } from "next/navigation";

export default async function LegacyStudentChatConversationPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  redirect(`/dashboard/messages/${sessionId}`);
}
