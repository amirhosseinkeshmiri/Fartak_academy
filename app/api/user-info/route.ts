import { NextResponse } from "next/server";
import { db } from "@/utils/db";
import { getSession } from "@/data-layer/user/getSession";
import {
  innovationFundAnswerForSave,
  SIGNUP_MODEL_VALUES,
} from "@/lib/signupModels";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GENDERS = new Set(["man", "woman"]);
const SIGNUP_MODELS = new Set<string>(SIGNUP_MODEL_VALUES);

function logStage(
  requestId: string,
  method: string,
  userId: string | null,
  stage: string,
  postgresCode?: string,
  postgresConstraint?: string,
) {
  const entry = {
    requestId,
    method,
    userId,
    stage,
    postgresCode,
    postgresConstraint,
  };
  if (postgresCode) console.error("user-info mutation failed", entry);
  else console.info("user-info request", entry);
}

function postgresConstraintName(error: unknown): string | undefined {
  if (!error || typeof error !== "object" || !("constraint" in error)) return;
  return typeof error.constraint === "string" ? error.constraint : undefined;
}

function postgresErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object" || !("code" in error)) return;
  return typeof error.code === "string" ? error.code : undefined;
}

function failure(message: string, status: number, field?: string) {
  return NextResponse.json(
    { success: false, ...(field ? { field } : {}), message },
    { status },
  );
}

export async function GET() {
  const requestId = crypto.randomUUID();
  const session = await getSession();
  if (!session) return failure("برای مشاهده اطلاعات وارد حساب شوید.", 401);

  logStage(requestId, "GET", session.user_id, "authenticated");
  try {
    const result = await db.query(
      `SELECT ui.*
       FROM users_info ui
       WHERE ui.user_id = $1::uuid
       LIMIT 1`,
      [session.user_id],
    );
    logStage(requestId, "GET", session.user_id, "database-complete");

    const data = result.rows[0];
    if (!data) {
      return NextResponse.json(
        { success: true, user: null, message: "اطلاعات تکمیلی ثبت نشده است." },
        { status: 200 },
      );
    }
    return NextResponse.json(
      { success: true, user: data, message: "اطلاعات دریافت شد." },
      { status: 200 },
    );
  } catch (error: unknown) {
    logStage(
      requestId,
      "GET",
      session.user_id,
      "database-error",
      postgresErrorCode(error),
    );
    return failure("دریافت اطلاعات انجام نشد. دوباره تلاش کنید.", 500);
  }
}

export async function POST(req: Request) {
  const requestId = crypto.randomUUID();
  const session = await getSession();
  if (!session) return failure("برای ذخیره اطلاعات وارد حساب شوید.", 401);

  logStage(requestId, "POST", session.user_id, "authenticated");
  if (
    typeof session.user_id !== "string" ||
    !UUID_PATTERN.test(session.user_id) ||
    typeof session.phone !== "string" ||
    !session.phone.trim()
  ) {
    logStage(requestId, "POST", session.user_id, "invalid-session-identity");
    return failure("نشست کاربری معتبر نیست. دوباره وارد حساب شوید.", 401);
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return failure("اطلاعات ارسالی معتبر نیست.", 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    logStage(requestId, "POST", session.user_id, "invalid-json");
    return failure("بدنه درخواست باید JSON معتبر باشد.", 400);
  }

  const requiredText = [
    "first_name",
    "last_name",
    "first_name_en",
    "last_name_en",
  ] as const;
  const textValues = Object.fromEntries(
    requiredText.map((field) => [
      field,
      typeof body[field] === "string" ? body[field].trim() : "",
    ]),
  ) as Record<(typeof requiredText)[number], string>;
  const age = Number(body.age);
  const nationalCode = String(body.national_code ?? "")
    .trim()
    .padStart(10, "0");
  const signupModel =
    typeof body.signup_model === "string" ? body.signup_model.trim() : "";
  const gender = typeof body.gender === "string" ? body.gender.trim() : "";
  const companyName =
    typeof body.company_name === "string" && body.company_name.trim()
      ? body.company_name.trim()
      : null;
  const companyNameEn =
    typeof body.company_name_en === "string" && body.company_name_en.trim()
      ? body.company_name_en.trim()
      : null;

  if (
    requiredText.some((field) => textValues[field].length < 2) ||
    !Number.isInteger(age) ||
    age < 18 ||
    age > 120 ||
    !/^\d{10}$/.test(nationalCode) ||
    !SIGNUP_MODELS.has(signupModel) ||
    !GENDERS.has(gender)
  ) {
    logStage(requestId, "POST", session.user_id, "validation-failed");
    return failure("اطلاعات ارسالی کامل یا معتبر نیست.", 400);
  }

  const answerResult = innovationFundAnswerForSave(
    signupModel,
    body.innovation_fund_answer,
  );
  if (!answerResult.success) {
    logStage(
      requestId,
      "POST",
      session.user_id,
      "conditional-validation-failed",
    );
    return failure(answerResult.message, 400, "innovation_fund_answer");
  }

  logStage(requestId, "POST", session.user_id, "validation-complete");
  try {
    await db.query(
      `INSERT INTO users_info (
         user_id, first_name, last_name, first_name_en, last_name_en,
         age, phone, company_name, company_name_en, national_code,
         signup_model, gender, innovation_fund_answer, registered_at
       ) VALUES (
         $1::uuid, $2::text, $3::text, $4::text, $5::text,
         $6::smallint, $7::text, $8::text, $9::text, $10::text,
         $11::text, $12::text, $13::text, NOW()
       )
       ON CONFLICT (user_id) DO UPDATE SET
         first_name = EXCLUDED.first_name,
         last_name = EXCLUDED.last_name,
         first_name_en = EXCLUDED.first_name_en,
         last_name_en = EXCLUDED.last_name_en,
         age = EXCLUDED.age,
         phone = EXCLUDED.phone,
         company_name = EXCLUDED.company_name,
         company_name_en = EXCLUDED.company_name_en,
         national_code = EXCLUDED.national_code,
         signup_model = EXCLUDED.signup_model,
         gender = EXCLUDED.gender,
         innovation_fund_answer = EXCLUDED.innovation_fund_answer`,
      [
        session.user_id,
        textValues.first_name,
        textValues.last_name,
        textValues.first_name_en,
        textValues.last_name_en,
        age,
        session.phone.trim(),
        companyName,
        companyNameEn,
        nationalCode,
        signupModel,
        gender,
        answerResult.value,
      ],
    );
    logStage(requestId, "POST", session.user_id, "database-complete");
    return NextResponse.json(
      { success: true, message: "اطلاعات با موفقیت ذخیره شد." },
      { status: 200 },
    );
  } catch (error: unknown) {
    const code = postgresErrorCode(error);
    logStage(
      requestId,
      "POST",
      session.user_id,
      "database-error",
      code,
      code === "23505" ? postgresConstraintName(error) : undefined,
    );
    if (code === "23505") {
      return failure("این کد ملی یا شماره تماس قبلاً ثبت شده است.", 409);
    }
    if (code === "23503") {
      return failure("حساب کاربری معتبر نیست. دوباره وارد حساب شوید.", 409);
    }
    return failure("ذخیره اطلاعات انجام نشد. دوباره تلاش کنید.", 500);
  }
}
