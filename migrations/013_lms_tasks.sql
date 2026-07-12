-- Migration 013: LMS Tasks (Assignment Submissions)
-- MANUAL EXECUTION REQUIRED:
--   psql "$DATABASE_URL" -f migrations/013_lms_tasks.sql
-- Requires migrations 007–012 to have been run first.

-- ============================================================
-- STEP 1 — Tasks (assignments given to students per chapter)
-- ============================================================
CREATE TABLE IF NOT EXISTS lms_tasks (
  id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id  UUID         NOT NULL REFERENCES lms_chapters (id) ON DELETE CASCADE,
  title       VARCHAR(255) NOT NULL,
  description TEXT,
  due_date    TIMESTAMP,
  max_score   INT          NOT NULL DEFAULT 100,
  created_at  TIMESTAMP    NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lms_tasks_chapter ON lms_tasks (chapter_id);

-- ============================================================
-- STEP 2 — Submissions (one per student per task)
-- ============================================================
CREATE TABLE IF NOT EXISTS lms_task_submissions (
  id           UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id      UUID         NOT NULL REFERENCES lms_tasks (id) ON DELETE CASCADE,
  student_id   VARCHAR(64)  NOT NULL,
  content      TEXT,
  file_url     VARCHAR(500),
  file_name    VARCHAR(255),
  status       VARCHAR(20)  NOT NULL DEFAULT 'submitted'
                 CHECK (status IN ('submitted', 'reviewing', 'graded', 'returned')),
  score        INT          CHECK (score >= 0),
  feedback     TEXT,
  graded_by    VARCHAR(64),
  submitted_at TIMESTAMP    NOT NULL DEFAULT NOW(),
  graded_at    TIMESTAMP,
  UNIQUE (task_id, student_id),
  CHECK (content IS NOT NULL OR file_url IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_lms_task_submissions_task    ON lms_task_submissions (task_id);
CREATE INDEX IF NOT EXISTS idx_lms_task_submissions_student ON lms_task_submissions (student_id);

-- ============================================================
-- MANUAL STEPS AFTER RUNNING THIS FILE
-- ============================================================
-- Verify tables exist:
--   \dt lms_tasks
--   \dt lms_task_submissions
