// user_id and phone are intentionally excluded — the API derives them from the verified JWT session.
export type AddUserPayload = {
  first_name: string;
  last_name: string;
  first_name_en: string;
  last_name_en: string;
  age: number;
  national_code: string;
  company_name?: string;
  company_name_en?: string;
  signup_model: string;
  innovation_fund_answer?: string;
  gender: string;
};

export async function addUser(user: AddUserPayload) {
  const res = await fetch("/api/user-info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(user),
  });
  const payload: unknown = await res.json().catch(() => null);
  const result =
    payload && typeof payload === "object"
      ? (payload as { success?: boolean; message?: string })
      : null;
  if (!res.ok || result?.success !== true) {
    throw new Error(
      result?.message ?? "ذخیره اطلاعات انجام نشد. دوباره تلاش کنید.",
    );
  }
  return result;
}
