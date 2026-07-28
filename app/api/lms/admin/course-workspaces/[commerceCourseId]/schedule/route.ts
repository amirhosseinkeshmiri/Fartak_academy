import { NextResponse } from "next/server";
import { requireAdmin } from "@/utils/authGuard";
import { getAdminCourseWorkspace } from "@/data-layer/admin/getAdminCourseWorkspace";
import {
  createCourseScheduleItem,
  reorderCourseScheduleItems,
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

async function educationalCourseId(commerceCourseId: string) {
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

export async function POST(
  request: Request,
  { params }: { params: Promise<{ commerceCourseId: string }> },
) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ success: false }, { status: 401 });
  }
  if (!isTrustedSameOriginMutation(request)) return forbiddenOrigin();
  try {
    const { commerceCourseId } = await params;
    const courseId = await educationalCourseId(commerceCourseId);
    if (!courseId) {
      return NextResponse.json(
        {
          success: false,
          code: "NOT_FOUND",
          message: "دوره آموزشی مرتبط یافت نشد.",
        },
        { status: 404 },
      );
    }
    const body = await request.json().catch(() => null);
    if (
      !hasOnlyObjectKeys(body, ["input"]) ||
      !hasOnlyObjectKeys(body.input, INPUT_KEYS)
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "VALIDATION_ERROR",
          message: "درخواست معتبر نیست.",
        },
        { status: 400 },
      );
    }
    const result = await createCourseScheduleItem({
      ...(body.input as Omit<CreateLmsScheduleItemInput, "courseId">),
      courseId,
    });
    return NextResponse.json(result, {
      status: adminMutationHttpStatus(result, 201),
    });
  } catch {
    return internalError();
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ commerceCourseId: string }> },
) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ success: false }, { status: 401 });
  }
  if (!isTrustedSameOriginMutation(request)) return forbiddenOrigin();
  try {
    const { commerceCourseId } = await params;
    const courseId = await educationalCourseId(commerceCourseId);
    if (!courseId) {
      return NextResponse.json({ success: false }, { status: 404 });
    }
    const body = await request.json().catch(() => null);
    if (
      !hasOnlyObjectKeys(body, ["orderedIds"]) ||
      !Array.isArray(body.orderedIds) ||
      !body.orderedIds.every((id) => typeof id === "string")
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "VALIDATION_ERROR",
          message: "ترتیب معتبر نیست.",
        },
        { status: 400 },
      );
    }
    const result = await reorderCourseScheduleItems(courseId, body.orderedIds);
    return NextResponse.json(result, {
      status: adminMutationHttpStatus(result),
    });
  } catch {
    return internalError();
  }
}
