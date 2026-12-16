"use client";

import { Button } from "@/components/ui/button";
import { adminMoveChapterAction } from "@/data-layer/lms/chapters/adminLmsChapters";
import { ChevronUp, ChevronDown } from "lucide-react";

export function MoveChapterButton({
  chapterId,
  courseId,
  direction,
  disabled,
}: {
  chapterId: string;
  courseId: string;
  direction: "up" | "down";
  disabled?: boolean;
}) {
  const Icon = direction === "up" ? ChevronUp : ChevronDown;
  return (
    <form action={adminMoveChapterAction.bind(null, chapterId, direction, courseId)}>
      <Button type="submit" size="sm" variant="ghost" disabled={disabled} title={direction === "up" ? "بالا" : "پایین"}>
        <Icon className="w-4 h-4" />
      </Button>
    </form>
  );
}
