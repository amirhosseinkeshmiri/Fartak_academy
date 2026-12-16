"use server";

import { db } from "@/utils/db";
import { getSession } from "./getSession";
import { UserInfoPayload } from "@/types/userInfo";

export async function getUser(): Promise<UserInfoPayload | null> {
  const session = await getSession();
  if (!session) return null;

  try {
    const result = await db.query(
      `
      SELECT ui.*, u.role
      FROM users_info ui
      JOIN users u ON u.id = ui.user_id
      WHERE ui.user_id = $1
      LIMIT 1
      `,
      [session.user_id],
    );

    if (result.rows[0]) {
      return { ...result.rows[0], role: session.role } as UserInfoPayload;
    }

    return {
      user_id: session.user_id,
      first_name: null,
      last_name: null,
      first_name_en: null,
      last_name_en: null,
      age: null,
      phone: session.phone,
      company_name: null,
      company_name_en: null,
      national_code: null,
      signup_model: null,
      innovation_fund_answer: null,
      role: session.role,
    };
  } catch {
    return {
      user_id: session.user_id,
      first_name: null,
      last_name: null,
      first_name_en: null,
      last_name_en: null,
      age: null,
      phone: session.phone,
      company_name: null,
      company_name_en: null,
      national_code: null,
      signup_model: null,
      innovation_fund_answer: null,
      role: session.role,
    };
  }
}
