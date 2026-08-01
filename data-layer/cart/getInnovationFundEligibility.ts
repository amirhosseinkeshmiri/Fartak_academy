import "server-only";
import { db } from "@/utils/db";
import { evaluateInnovationFundProfile } from "@/lib/signupModels";

export type InnovationFundEligibility = {
  eligible: boolean;
  reason:
    | "eligible"
    | "wrong_signup_model"
    | "missing_answer"
    | "missing_profile";
};

export async function getInnovationFundEligibility(
  authenticatedUserId: string,
): Promise<InnovationFundEligibility> {
  const result = await db.query<{
    signup_model: string | null;
    innovation_fund_answer: string | null;
  }>(
    `SELECT
       signup_model,
       innovation_fund_answer
     FROM users_info
     WHERE user_id = $1
     LIMIT 1`,
    [authenticatedUserId],
  );
  const profile = result.rows[0];
  if (!profile) return { eligible: false, reason: "missing_profile" };
  const reason = evaluateInnovationFundProfile(
    profile.signup_model,
    profile.innovation_fund_answer,
  );
  return { eligible: reason === "eligible", reason };
}
