BEGIN;

ALTER TABLE users_info
  ADD COLUMN IF NOT EXISTS innovation_fund_answer TEXT NULL;

COMMENT ON COLUMN users_info.innovation_fund_answer IS
  'Conditional profile answer used only for the innovation-fund signup model.';

COMMIT;

-- Reversible operator rollback, only if application code no longer reads the field:
-- ALTER TABLE users_info DROP COLUMN IF EXISTS innovation_fund_answer;
