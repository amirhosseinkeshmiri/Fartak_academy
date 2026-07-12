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
  gender: string;
};

export async function addUser(user: AddUserPayload) {
  const res = await fetch("/api/user-info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(user),
  });
  if (!res.ok) throw new Error("Error saving user info");
  return res.json();
}
