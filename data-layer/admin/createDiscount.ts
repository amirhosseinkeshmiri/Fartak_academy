"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";
import type { AdminMutationResult } from "@/lib/adminMutation";

export async function createDiscount(data: {
  name: string;
  value: number;
  type: "percent" | "fixed";
  max_uses?: number | null;
  expires_at?: string | null;
}): Promise<AdminMutationResult> {
  await requireAdmin();
  const name = data.name.trim();
  if (
    !name ||
    name.length > 100 ||
    !Number.isFinite(data.value) ||
    data.value <= 0 ||
    !["percent", "fixed"].includes(data.type) ||
    (data.max_uses !== undefined &&
      data.max_uses !== null &&
      (!Number.isSafeInteger(data.max_uses) || data.max_uses <= 0))
  ) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "اطلاعات کد تخفیف معتبر نیست.",
    };
  }
  try {
    await db.query(
    `
    INSERT INTO discount (name, value, type, max_uses, expires_at)
    VALUES ($1, $2, $3, $4, $5)
    `,
    [name, data.value, data.type, data.max_uses ?? null, data.expires_at ?? null],
  );
    revalidatePath("/admin/discounts");
    return { success: true, message: "کد تخفیف با موفقیت ایجاد شد." };
  } catch (error) {
    const databaseCode =
      typeof error === "object" && error && "code" in error
        ? String(error.code)
        : undefined;
    console.error("admin_discount_create_failed", { databaseCode });
    return {
      success: false,
      code: databaseCode === "23505" ? "CONFLICT" : "DATABASE_ERROR",
      message:
        databaseCode === "23505"
          ? "کد تخفیفی با این نام از قبل وجود دارد."
          : "ایجاد کد تخفیف انجام نشد.",
    };
  }
}

export async function deleteDiscount(id: number): Promise<AdminMutationResult> {
  await requireAdmin();
  if (!Number.isSafeInteger(id) || id <= 0) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      message: "شناسه کد تخفیف معتبر نیست.",
    };
  }
  try {
    const deleted = await db.query(
      `DELETE FROM discount WHERE id = $1 RETURNING id`,
      [id],
    );
    if (!deleted.rows[0]) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "کد تخفیف موردنظر یافت نشد.",
      };
    }
    revalidatePath("/admin/discounts");
    return { success: true, message: "کد تخفیف با موفقیت حذف شد." };
  } catch (error) {
    console.error(
      "admin_discount_delete_failed",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      success: false,
      code: "DATABASE_ERROR",
      message: "حذف کد تخفیف انجام نشد.",
    };
  }
}

export async function deleteDiscountAction(
  id: number,
  _previousState: AdminMutationResult,
  _formData: FormData,
): Promise<AdminMutationResult> {
  void _previousState;
  void _formData;
  return deleteDiscount(id);
}
