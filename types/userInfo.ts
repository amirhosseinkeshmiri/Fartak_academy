export interface UserInfoPayload {
  user_id: string;
  first_name: string | null;
  last_name: string | null;
  first_name_en: string | null;
  last_name_en: string | null;
  age: number | null;
  gender?: string | null;
  national_code: string | null;
  company_name?: string | null;
  company_name_en?: string | null;
  courses_count?: number;
  certificates_count?: number;
  phone?: string | null;
  signup_model: string | null;
  innovation_fund_answer?: string | null;
  role?: string;
}
