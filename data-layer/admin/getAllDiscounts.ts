"use server";

import { db } from "@/utils/db";
import { requireAdmin } from "@/utils/authGuard";

export type DiscountRow = {
  id: number;
  name: string;
  value: number;
  type: string;
  max_uses: number | null;
  uses_count: number;
  expires_at: string | null;
  created_at: string;
};

export async function getAllDiscounts(): Promise<DiscountRow[]> {
  await requireAdmin();
  const result = await db.query(
    `SELECT id, name, value, type, max_uses, uses_count, expires_at, created_at
       FROM discount
      ORDER BY id DESC NULLS LAST`
  );
  return result.rows as DiscountRow[];
}
