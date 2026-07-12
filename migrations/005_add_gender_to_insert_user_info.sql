-- Migration 005: Add gender to insert_user_info, remove courses_count/certificates_count params
-- Fixes Issue #9 (courses_count reset on every profile save) and adds gender support.
-- Creates 12-param version alongside existing 13-param. Deploy app code then drop old function.

CREATE OR REPLACE FUNCTION insert_user_info(
  p_user_id         UUID,
  p_first_name      TEXT,
  p_last_name       TEXT,
  p_first_name_en   TEXT,
  p_last_name_en    TEXT,
  p_age             SMALLINT,
  p_phone           TEXT,
  p_company_name    TEXT,
  p_company_name_en TEXT,
  p_national_code   TEXT,
  p_signup_model    TEXT,
  p_gender          TEXT
) RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  result JSONB;
BEGIN
  INSERT INTO users_info (
    user_id, first_name, last_name, first_name_en, last_name_en,
    age, phone, company_name, company_name_en, national_code,
    signup_model, gender, registered_at
  )
  VALUES (
    p_user_id, p_first_name, p_last_name, p_first_name_en, p_last_name_en,
    p_age, p_phone, p_company_name, p_company_name_en, p_national_code,
    p_signup_model, p_gender, NOW()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    first_name      = EXCLUDED.first_name,
    last_name       = EXCLUDED.last_name,
    first_name_en   = EXCLUDED.first_name_en,
    last_name_en    = EXCLUDED.last_name_en,
    age             = EXCLUDED.age,
    phone           = EXCLUDED.phone,
    company_name    = EXCLUDED.company_name,
    company_name_en = EXCLUDED.company_name_en,
    national_code   = EXCLUDED.national_code,
    signup_model    = EXCLUDED.signup_model,
    gender          = EXCLUDED.gender;
    -- courses_count and certificates_count intentionally omitted: never reset on profile save

  SELECT to_jsonb(ui) INTO result
  FROM users_info ui
  WHERE ui.user_id = p_user_id;

  RETURN result;
END;
$$;
