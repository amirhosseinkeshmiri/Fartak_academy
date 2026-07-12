-- Migration 002: Close two High payment vulnerabilities.
-- Run this once against your PostgreSQL database before deploying the new code.

-- 1. TOCTOU fix: snapshot which courses were in the cart when the payment token
--    was issued. Enrollment uses this column instead of the live courses_id,
--    so courses added after the token was created are never enrolled.
ALTER TABLE cart
  ADD COLUMN IF NOT EXISTS locked_courses_id UUID[] DEFAULT NULL;

-- 2. RefNum reuse fix: record every RefNum the moment it is consumed by a
--    successful bank verification. The PRIMARY KEY constraint is the atomic
--    guard — only the first INSERT succeeds; any replay or cross-cart reuse
--    attempt hits ON CONFLICT and is rejected before DB writes happen.
CREATE TABLE IF NOT EXISTS processed_refnums (
  ref_num      TEXT      PRIMARY KEY,
  cart_uuid    TEXT      NOT NULL,
  processed_at TIMESTAMP NOT NULL DEFAULT NOW()
);
