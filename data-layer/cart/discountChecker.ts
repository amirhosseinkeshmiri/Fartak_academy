"use server";

import { db } from "@/utils/db";

export async function discountChecker(code: string) {
  try {
    const normalizedCode = code.trim();
    if (!normalizedCode) {
      return {
        valid: false,
        message: "not valid",
      };
    }

    const result = await db.query(
      `
      SELECT value, type
      FROM discount
      WHERE name = $1
        AND (expires_at IS NULL OR expires_at > NOW())
        AND (max_uses IS NULL OR uses_count < max_uses)
      LIMIT 1
      `,
      [normalizedCode],
    );

    if (result.rows.length === 0) {
      return {
        valid: false,
        message: "not valid",
      };
    }

    return {
      valid: true,
      discount: result.rows[0],
    };
  } catch {
    return {
      valid: false,
      message: "not valid",
    };
  }
}
