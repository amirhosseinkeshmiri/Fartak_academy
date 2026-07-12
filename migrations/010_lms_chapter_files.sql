-- Migration 010: LMS Chapter Files — resource files attached to chapters
-- MANUAL EXECUTION REQUIRED:
--   psql "$DATABASE_URL" -f migrations/010_lms_chapter_files.sql
-- Requires migrations 007–009 to have been run first.

CREATE TABLE IF NOT EXISTS lms_chapter_files (
  id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id    UUID         NOT NULL REFERENCES lms_chapters (id) ON DELETE CASCADE,
  name          VARCHAR(255) NOT NULL,                    -- display name
  url           VARCHAR(500) NOT NULL,                    -- path under /public
  mime_type     VARCHAR(100),
  size_bytes    BIGINT,
  uploaded_by   VARCHAR(64)  NOT NULL,                    -- admin/teacher users.id
  uploaded_at   TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lms_chapter_files_chapter_id ON lms_chapter_files (chapter_id);

-- ============================================================
-- MANUAL STEPS AFTER RUNNING THIS FILE
-- ============================================================
-- Verify table exists:
--   \dt lms_chapter_files
