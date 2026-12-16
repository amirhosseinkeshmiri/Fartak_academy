-- Migration 024: Snapshot the authoritative server quote before issuing a
-- payment token. All amounts are stored in rials, matching SEP and cart.pay.
-- Existing historical carts remain valid because every column is nullable.

ALTER TABLE cart
  ADD COLUMN IF NOT EXISTS quoted_original_amount_rials BIGINT,
  ADD COLUMN IF NOT EXISTS quoted_automatic_discount_percent SMALLINT,
  ADD COLUMN IF NOT EXISTS quoted_automatic_discount_amount_rials BIGINT,
  ADD COLUMN IF NOT EXISTS quoted_payable_amount_rials BIGINT,
  ADD COLUMN IF NOT EXISTS quoted_discount_source TEXT,
  ADD COLUMN IF NOT EXISTS quoted_at TIMESTAMP;

ALTER TABLE cart
  DROP CONSTRAINT IF EXISTS cart_quoted_discount_percent_range,
  ADD CONSTRAINT cart_quoted_discount_percent_range
    CHECK (
      quoted_automatic_discount_percent IS NULL
      OR quoted_automatic_discount_percent BETWEEN 0 AND 100
    ),
  DROP CONSTRAINT IF EXISTS cart_quoted_amounts_nonnegative,
  ADD CONSTRAINT cart_quoted_amounts_nonnegative
    CHECK (
      (quoted_original_amount_rials IS NULL OR quoted_original_amount_rials >= 0)
      AND (
        quoted_automatic_discount_amount_rials IS NULL
        OR quoted_automatic_discount_amount_rials >= 0
      )
      AND (quoted_payable_amount_rials IS NULL OR quoted_payable_amount_rials >= 0)
    ),
  DROP CONSTRAINT IF EXISTS cart_quoted_discount_source_known,
  ADD CONSTRAINT cart_quoted_discount_source_known
    CHECK (
      quoted_discount_source IS NULL
      OR quoted_discount_source IN (
        'innovation_fund',
        'growth_center',
        'arrazi_companies'
      )
    );

-- Rollback (only before deploying code that reads these columns):
-- ALTER TABLE cart
--   DROP COLUMN quoted_at,
--   DROP COLUMN quoted_discount_source,
--   DROP COLUMN quoted_payable_amount_rials,
--   DROP COLUMN quoted_automatic_discount_amount_rials,
--   DROP COLUMN quoted_automatic_discount_percent,
--   DROP COLUMN quoted_original_amount_rials;
