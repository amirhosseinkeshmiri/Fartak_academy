-- Migration 011: LMS Progress — track lesson completion per user
-- MANUAL EXECUTION REQUIRED:
--   psql "$DATABASE_URL" -f migrations/011_lms_progress.sql
-- Requires migrations 007–010 to have been run first.

CREATE TABLE IF NOT EXISTS lms_progress (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       VARCHAR(64) NOT NULL,                    -- users.id
  lesson_id     UUID        NOT NULL REFERENCES lms_lessons (id) ON DELETE CASCADE,
  completed_at  TIMESTAMP   NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_lms_progress_user_id   ON lms_progress (user_id);
CREATE INDEX IF NOT EXISTS idx_lms_progress_lesson_id ON lms_progress (lesson_id);

-- ============================================================
-- MANUAL STEPS AFTER RUNNING THIS FILE
-- ============================================================
-- Verify table exists:
--   \dt lms_progress
