-- Migration 003: Store the applied discount code on the cart row.
-- This lets the receipt handler atomically increment uses_count after
-- the bank confirms payment, binding the redemption to the specific cart.
ALTER TABLE cart
  ADD COLUMN IF NOT EXISTS discount_code TEXT DEFAULT NULL;
