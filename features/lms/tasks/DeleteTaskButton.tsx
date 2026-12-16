"use client";

import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { adminDeleteTask } from "@/data-layer/lms/tasks/adminLmsTasks";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function DeleteTaskButton({ taskId }: { taskId: string }) {
  const router  = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleDelete() {
    if (!confirm("حذف این تکلیف و تمام پاسخ‌های آن؟ این عملیات برگشت‌پذیر نیست.")) return;
    setBusy(true);
    try {
      const result = await adminDeleteTask(taskId);
      if (!result.success) throw new Error(result.message);
      router.back();
      router.refresh();
    } catch {
      setBusy(false);
    }
  }

  return (
    <Button variant="destructive" size="sm" onClick={handleDelete} disabled={busy}>
      <Trash2 className="w-4 h-4 me-1" />
      {busy ? "حذف..." : "حذف تکلیف"}
    </Button>
  );
}
