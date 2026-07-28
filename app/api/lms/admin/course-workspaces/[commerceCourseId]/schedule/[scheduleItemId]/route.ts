import { NextResponse } from "next/server";
import { requireAdmin } from "@/utils/authGuard";
import { getAdminCourseWorkspace } from "@/data-layer/admin/getAdminCourseWorkspace";
import {
  cancelCourseScheduleItem,
  deleteDraftScheduleItem,
  markCourseScheduleItemCompleted,
  rescheduleCourseScheduleItem,
  updateCourseScheduleItem,
} from "@/data-layer/lms/schedule/lmsCourseSchedule";
import type { CreateLmsScheduleItemInput } from "@/features/lms/schedule/types";
import {
  hasOnlyObjectKeys,
  isTrustedSameOriginMutation,
} from "@/lib/adminRequestSecurity";
import { adminMutationHttpStatus } from "@/lib/adminMutation";

const INPUT_KEYS = [
  "chapterId",
  "teacherId",
  "title",
  "description",
  "startsAtLocal",
  "endsAtLocal",
  "deliveryType",
  "location",
  "meetingUrl",
  "status",
  "sortOrder",
] as const;

async function context(commerceCourseId: string) {
  const workspace = await getAdminCourseWorkspace(commerceCourseId);
  return workspace?.identity.educationalCourseId ?? null;
}

function forbiddenOrigin() {
  return NextResponse.json(
    { success: false, code: "FORBIDDEN", message: "مبدأ درخواست معتبر نیست." },
    { status: 403 },
  );
}

function internalError() {
  return NextResponse.json(
    {
      success: false,
      code: "INTERNAL_ERROR",
      message: "ثبت تغییرات انجام نشد.",
    },
    { status: 500 },
  );
}

export async function PATCH(
  request: Request,
  {
    params,
  }: {
    params: Promise<{ commerceCourseId: string; scheduleItemId: string }>;
  },
) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ success: false }, { status: 401 });
  }
  if (!isTrustedSameOriginMutation(request)) return forbiddenOrigin();
  try {
    const { commerceCourseId, scheduleItemId } = await params;
    const courseId = await context(commerceCourseId);
    if (!courseId)
      return NextResponse.json({ success: false }, { status: 404 });
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false }, { status: 400 });
    }

    let result;
    if (
      hasOnlyObjectKeys(body, ["action", "input"]) &&
      body.action === "update" &&
      hasOnlyObjectKeys(body.input, INPUT_KEYS)
    ) {
      result = await updateCourseScheduleItem({
        ...(body.input as Omit<CreateLmsScheduleItemInput, "courseId">),
        courseId,
        scheduleItemId,
      });
    } else if (
      hasOnlyObjectKeys(body, ["action"]) &&
      body.action === "cancel"
    ) {
      result = await cancelCourseScheduleItem(courseId, scheduleItemId);
    } else if (
      hasOnlyObjectKeys(body, ["action"]) &&
      body.action === "complete"
    ) {
      result = await markCourseScheduleItemCompleted(courseId, scheduleItemId);
    } else if (
      hasOnlyObjectKeys(body, ["action", "startsAtLocal", "endsAtLocal"]) &&
      body.action === "reschedule" &&
      typeof body.startsAtLocal === "string" &&
      typeof body.endsAtLocal === "string"
    ) {
      result = await rescheduleCourseScheduleItem({
        courseId,
        scheduleItemId,
        startsAtLocal: body.startsAtLocal,
        endsAtLocal: body.endsAtLocal,
      });
    } else {
      return NextResponse.json(
        {
          success: false,
          code: "VALIDATION_ERROR",
          message: "درخواست معتبر نیست.",
        },
        { status: 400 },
      );
    }
    return NextResponse.json(result, {
      status: adminMutationHttpStatus(result),
    });
  } catch {
    return internalError();
  }
}

export async function DELETE(
  request: Request,
  {
    params,
  }: {
    params: Promise<{ commerceCourseId: string; scheduleItemId: string }>;
  },
) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ success: false }, { status: 401 });
  }
  if (!isTrustedSameOriginMutation(request)) return forbiddenOrigin();
  try {
    const { commerceCourseId, scheduleItemId } = await params;
    const courseId = await context(commerceCourseId);
    if (!courseId)
      return NextResponse.json({ success: false }, { status: 404 });
    const result = await deleteDraftScheduleItem(courseId, scheduleItemId);
    return NextResponse.json(result, {
      status: adminMutationHttpStatus(result),
    });
  } catch {
    return internalError();
  }
}
