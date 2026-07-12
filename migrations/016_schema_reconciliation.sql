-- =============================================================================
-- Migration 016: Schema Reconciliation
-- Generated 2026-06-30 after comparing production schema vs application code.
--
-- SCOPE: fixes 4 gaps found in the existing production database.
-- All other tables, columns, constraints, FKs, and functions are already
-- correct — this file touches nothing else.
--
-- SAFE TO RE-RUN: all statements are idempotent (IF NOT EXISTS / DO $$ guard).
--
-- EXECUTION:
--   psql "$DATABASE_URL" -f migrations/016_schema_reconciliation.sql
-- =============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. lms_courses — add missing image and price columns
--
--    Both columns appear in every SELECT, INSERT, and UPDATE that the
--    application issues against lms_courses (adminLmsCourses.ts, getLmsCourse.ts,
--    getUserLmsCourses.ts, etc.).  The columns were present in the CREATE TABLE
--    definition (migration 007) but were never added via an explicit ALTER TABLE,
--    so the IF NOT EXISTS guard on the CREATE TABLE silently skipped them on
--    databases where the table already existed.
-- ---------------------------------------------------------------------------

ALTER TABLE lms_courses
  ADD COLUMN IF NOT EXISTS image VARCHAR(500),
  ADD COLUMN IF NOT EXISTS price NUMERIC(12,0) NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------------
-- 2. lms_chapter_files — rename created_at → uploaded_at
--
--    The files API route (GET /api/lms/admin/chapters/[chapterId]/files) runs:
--      SELECT id, name, url, mime_type, size_bytes, uploaded_at
--        FROM lms_chapter_files
--       WHERE chapter_id = $1
--       ORDER BY uploaded_at DESC
--    Production has this column named created_at; every query referencing
--    uploaded_at will fail with "column does not exist" until renamed.
--    The DO $$ guard makes this idempotent.
-- ---------------------------------------------------------------------------

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name   = 'lms_chapter_files'
       AND column_name  = 'created_at'
  ) THEN
    ALTER TABLE lms_chapter_files RENAME COLUMN created_at TO uploaded_at;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3. users_info — add email column
--
--    The mentor student detail page queries ui.email from users_info.
--    This column does not exist in production.
-- ---------------------------------------------------------------------------

ALTER TABLE users_info
  ADD COLUMN IF NOT EXISTS email VARCHAR(255);

COMMIT;

-- =============================================================================
-- POST-MIGRATION VERIFICATION
-- Run these queries after COMMIT to confirm all 4 changes applied correctly.
-- =============================================================================
--
--   -- 1 & 2: lms_courses should now have image and price
--   SELECT column_name, data_type
--     FROM information_schema.columns
--    WHERE table_schema = 'public'
--      AND table_name   = 'lms_courses'
--      AND column_name IN ('image', 'price')
--    ORDER BY column_name;
--   -- Expected: 2 rows (image varchar, price numeric)
--
--   -- 3: lms_chapter_files should have uploaded_at (not created_at)
--   SELECT column_name
--     FROM information_schema.columns
--    WHERE table_schema = 'public'
--      AND table_name   = 'lms_chapter_files'
--      AND column_name IN ('created_at', 'uploaded_at');
--   -- Expected: 1 row — uploaded_at only
--
--   -- 4: users_info should have email
--   SELECT column_name
--     FROM information_schema.columns
--    WHERE table_schema = 'public'
--      AND table_name   = 'users_info'
--      AND column_name  = 'email';
--   -- Expected: 1 row
--
-- =============================================================================
