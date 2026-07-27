-- Migration 021: private task attachments and immutable submission revisions
-- Requires migrations 013 and 019. Review and run only against an approved
-- non-production database before deployment.

BEGIN;

CREATE TABLE IF NOT EXISTS lms_task_files (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id       UUID NOT NULL REFERENCES lms_tasks(id) ON DELETE CASCADE,
  storage_key   TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type     TEXT,
  size_bytes    BIGINT CHECK (size_bytes IS NULL OR size_bytes >= 0),
  uploaded_by   UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT lms_task_files_storage_key_unique UNIQUE (storage_key)
);

CREATE INDEX IF NOT EXISTS idx_lms_task_files_task
  ON lms_task_files(task_id, created_at);

CREATE TABLE IF NOT EXISTS lms_task_submission_revisions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id   UUID NOT NULL
    REFERENCES lms_task_submissions(id) ON DELETE CASCADE,
  revision_number INTEGER NOT NULL CHECK (revision_number > 0),
  content          TEXT,
  storage_key      TEXT,
  original_name    TEXT,
  mime_type        TEXT,
  size_bytes       BIGINT CHECK (size_bytes IS NULL OR size_bytes >= 0),
  submitted_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_by     UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT lms_task_submission_revision_content_chk
    CHECK (content IS NOT NULL OR storage_key IS NOT NULL),
  CONSTRAINT lms_task_submission_revision_number_unique
    UNIQUE (submission_id, revision_number)
);

CREATE INDEX IF NOT EXISTS idx_lms_submission_revisions_latest
  ON lms_task_submission_revisions(submission_id, revision_number DESC);

-- Idempotent revision-1 backfill. Existing bytes remain in lms/submissions.
-- Metadata that was never stored (MIME and size) remains NULL.
INSERT INTO lms_task_submission_revisions (
  submission_id,
  revision_number,
  content,
  storage_key,
  original_name,
  mime_type,
  size_bytes,
  submitted_at,
  submitted_by
)
SELECT
  submission.id,
  1,
  submission.content,
  CASE
    WHEN submission.file_url LIKE '/api/lms/submissions/files/%'
      THEN 'submissions/' ||
        SUBSTRING(
          submission.file_url
          FROM LENGTH('/api/lms/submissions/files/') + 1
        )
    ELSE NULL
  END,
  submission.file_name,
  NULL,
  NULL,
  submission.submitted_at,
  submission.student_id
FROM lms_task_submissions submission
WHERE (submission.content IS NOT NULL OR submission.file_url IS NOT NULL)
  AND NOT EXISTS (
    SELECT 1
    FROM lms_task_submission_revisions revision
    WHERE revision.submission_id = submission.id
  );

COMMIT;

-- Verification:
--   SELECT to_regclass('public.lms_task_files');
--   SELECT to_regclass('public.lms_task_submission_revisions');
--   SELECT COUNT(*) FROM lms_task_submissions;
--   SELECT COUNT(DISTINCT submission_id)
--     FROM lms_task_submission_revisions;
--
-- Manual rollback (destructive; only before the application writes new data):
--   BEGIN;
--   DROP TABLE IF EXISTS lms_task_submission_revisions;
--   DROP TABLE IF EXISTS lms_task_files;
--   COMMIT;
--
-- Preferred rollback after use: roll application code back and retain both
-- additive tables and private files until an audited export/retention decision.
