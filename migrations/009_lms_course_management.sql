-- Migration 009: LMS Course Management — extend lms_courses with instructor fields
-- MANUAL EXECUTION REQUIRED:
--   psql "$DATABASE_URL" -f migrations/009_lms_course_management.sql
-- Requires migrations 007 and 008 to have been run first.

-- ============================================================
-- STEP 1 — Add instructor metadata to lms_courses
-- ============================================================
ALTER TABLE lms_courses
  ADD COLUMN IF NOT EXISTS instructor_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS instructor_bio  TEXT;

-- ============================================================
-- MANUAL STEPS AFTER RUNNING THIS FILE
-- ============================================================
-- Verify columns added:
--   \d lms_courses
-- Expected new columns: instructor_name, instructor_bio
