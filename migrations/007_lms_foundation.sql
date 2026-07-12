-- Migration 007: LMS Foundation — core tables for the Learning Management System
-- MANUAL EXECUTION REQUIRED:
--   psql "$DATABASE_URL" -f migrations/007_lms_foundation.sql
-- OR:
--   npx tsx scripts/run-migration.ts 007_lms_foundation.sql
--
-- IMPORTANT: Run STEP 0 verification query first.
-- This migration is fully idempotent (IF NOT EXISTS / IF EXISTS guards on every statement).

-- ============================================================
-- STEP 0 — PRE-FLIGHT CHECK (run & verify before the rest)
-- ============================================================
-- Verify there are no unexpected role values that would violate the new constraint:
--   SELECT DISTINCT role FROM users;
-- Expected output: only 'user' and/or 'admin'.
-- If other values appear, UPDATE those rows before running STEP 1.

-- ============================================================
-- STEP 1 — Extend users.role to accept teacher & mentor
-- ============================================================
-- Drop the existing CHECK constraint if one exists (safe no-op if it doesn't).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'users_role_check' AND conrelid = 'users'::regclass
  ) THEN
    ALTER TABLE users DROP CONSTRAINT users_role_check;
  END IF;
END$$;

-- Add the extended constraint. Existing rows with 'user' or 'admin' are unaffected.
ALTER TABLE users
  ADD CONSTRAINT users_role_check
  CHECK (role IN ('user', 'admin', 'teacher', 'mentor'));

-- ============================================================
-- STEP 2 — LMS Courses
-- ============================================================
CREATE TABLE IF NOT EXISTS lms_courses (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  slug          VARCHAR(255) NOT NULL UNIQUE,           -- URL-safe identifier
  title         VARCHAR(255) NOT NULL,
  title_en      VARCHAR(255),
  description   TEXT,
  image         VARCHAR(500),
  status        VARCHAR(20)  NOT NULL DEFAULT 'draft',  -- draft | published | archived
  price         NUMERIC(12,0) NOT NULL DEFAULT 0,
  created_at    TIMESTAMP    NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lms_courses_slug   ON lms_courses (slug);
CREATE INDEX IF NOT EXISTS idx_lms_courses_status ON lms_courses (status);

-- ============================================================
-- STEP 3 — LMS Chapters
-- ============================================================
CREATE TABLE IF NOT EXISTS lms_chapters (
  id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id     UUID         NOT NULL REFERENCES lms_courses (id) ON DELETE CASCADE,
  title         VARCHAR(255) NOT NULL,
  description   TEXT,
  order_index   INTEGER      NOT NULL DEFAULT 0,        -- for ordered display / drag-drop
  created_at    TIMESTAMP    NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lms_chapters_course_id ON lms_chapters (course_id);

-- ============================================================
-- STEP 4 — LMS Lessons
-- ============================================================
CREATE TABLE IF NOT EXISTS lms_lessons (
  id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id    UUID         NOT NULL REFERENCES lms_chapters (id) ON DELETE CASCADE,
  title         VARCHAR(255) NOT NULL,
  content       TEXT,
  order_index   INTEGER      NOT NULL DEFAULT 0,
  duration_min  INTEGER,                                -- estimated duration in minutes
  created_at    TIMESTAMP    NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lms_lessons_chapter_id ON lms_lessons (chapter_id);

-- ============================================================
-- STEP 5 — LMS Enrollments (isolated from existing enrollments table)
-- ============================================================
-- NOTE: user_id references users(id). Verify the exact column type of users.id
-- (UUID vs SERIAL). Adjust the column type below to match if needed.
CREATE TABLE IF NOT EXISTS lms_enrollments (
  id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       VARCHAR(64)  NOT NULL,                  -- matches users.id type
  course_id     UUID         NOT NULL REFERENCES lms_courses (id) ON DELETE CASCADE,
  enrolled_at   TIMESTAMP    NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_lms_enrollments_user_id   ON lms_enrollments (user_id);
CREATE INDEX IF NOT EXISTS idx_lms_enrollments_course_id ON lms_enrollments (course_id);

-- ============================================================
-- MANUAL STEPS REQUIRED AFTER RUNNING THIS FILE
-- ============================================================
-- 1. Verify tables created:
--      \dt lms_*
-- 2. Verify role constraint updated:
--      \d users
-- 3. To promote a user to teacher:
--      UPDATE users SET role = 'teacher' WHERE id = '<uuid>';
-- 4. To promote a user to mentor:
--      UPDATE users SET role = 'mentor' WHERE id = '<uuid>';
