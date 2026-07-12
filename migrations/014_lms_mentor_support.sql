-- Migration 014: Mentor Support — notes and session tracking
-- MANUAL EXECUTION REQUIRED:
--   psql "$DATABASE_URL" -f migrations/014_lms_mentor_support.sql
-- Requires migrations 007–013 to have been run first.

-- ============================================================
-- STEP 1 — Mentor notes per student (one living document per pair)
-- ============================================================
CREATE TABLE IF NOT EXISTS lms_mentor_notes (
  id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id   VARCHAR(64)  NOT NULL,
  student_id  VARCHAR(64)  NOT NULL,
  content     TEXT         NOT NULL DEFAULT '',
  updated_at  TIMESTAMP    NOT NULL DEFAULT NOW(),
  UNIQUE (mentor_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_lms_mentor_notes_mentor ON lms_mentor_notes (mentor_id);

-- ============================================================
-- STEP 2 — Mentor session log (each session is one row)
-- ============================================================
CREATE TABLE IF NOT EXISTS lms_mentor_sessions (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id    VARCHAR(64) NOT NULL,
  student_id   VARCHAR(64) NOT NULL,
  course_id    UUID        REFERENCES lms_courses (id) ON DELETE SET NULL,
  session_date DATE        NOT NULL DEFAULT CURRENT_DATE,
  duration_min INT         CHECK (duration_min > 0),
  topic        VARCHAR(500),
  notes        TEXT,
  created_at   TIMESTAMP   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lms_mentor_sessions_mentor  ON lms_mentor_sessions (mentor_id);
CREATE INDEX IF NOT EXISTS idx_lms_mentor_sessions_student ON lms_mentor_sessions (mentor_id, student_id);

-- ============================================================
-- MANUAL STEPS AFTER RUNNING THIS FILE
-- ============================================================
--   \dt lms_mentor_notes
--   \dt lms_mentor_sessions
