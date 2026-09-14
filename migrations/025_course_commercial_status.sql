-- Migration 025: Commerce course display/commercial status
--
-- This status is independent from courses.status, which continues to control
-- catalogue publication and purchase availability.

BEGIN;

SET LOCAL search_path = public, pg_catalog;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '5min';

ALTER TABLE courses
  ADD COLUMN IF NOT EXISTS commercial_status TEXT;

UPDATE courses
   SET commercial_status = 'in_progress'
 WHERE commercial_status IS NULL;

ALTER TABLE courses
  ALTER COLUMN commercial_status SET DEFAULT 'in_progress',
  ALTER COLUMN commercial_status SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'courses_commercial_status_chk'
       AND conrelid = 'courses'::regclass
  ) THEN
    ALTER TABLE courses
      ADD CONSTRAINT courses_commercial_status_chk
      CHECK (commercial_status IN ('in_progress', 'offline_purchase'));
  END IF;
END $$;

COMMIT;

-- Existing courses receive 'in_progress' (Persian label: در حال برگزاری).
-- Run this migration before deploying code that creates or edits courses.
