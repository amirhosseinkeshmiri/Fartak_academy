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
    `SELECT * FROM discount ORDER BY id DESC NULLS LAST`
  );
  return result.rows as DiscountRow[];
}
