"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";
import { revalidatePath } from "next/cache";

export async function createDiscount(data: {
  name: string;
  value: number;
  type: "percent" | "fixed";
  max_uses?: number | null;
  expires_at?: string | null;
}) {
  await requireAdmin();
  await db.query(
    `
    INSERT INTO discount (name, value, type, max_uses, expires_at)
    VALUES ($1, $2, $3, $4, $5)
    `,
    [data.name, data.value, data.type, data.max_uses ?? null, data.expires_at ?? null]
  );
  revalidatePath("/admin/discounts");
}

export async function deleteDiscount(id: number) {
  await requireAdmin();
  await db.query(`DELETE FROM discount WHERE id = $1`, [id]);
  revalidatePath("/admin/discounts");
}
