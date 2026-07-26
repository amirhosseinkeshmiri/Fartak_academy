-- Migration 020: course-level teachers and mentor <-> teacher conversations
--
-- Purpose:
--   Keep chapter teaching assignments unchanged while adding one explicit
--   communication teacher per LMS course. Extend the existing chat session
--   table so mentor/student and mentor/teacher conversations share the same
--   messages, attachments, APIs, and UI.
--
-- This migration is forward-only and contains no inferred assignment backfill.

BEGIN;

CREATE TABLE IF NOT EXISTS lms_course_teacher_assignments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id   UUID        NOT NULL
    REFERENCES lms_courses (id) ON DELETE CASCADE,
  teacher_id  UUID        NOT NULL
    REFERENCES users (id) ON DELETE RESTRICT,
  assigned_by UUID        NOT NULL
    REFERENCES users (id) ON DELETE RESTRICT,
  assigned_at TIMESTAMP   NOT NULL DEFAULT NOW(),
  CONSTRAINT lms_course_teacher_course_unique UNIQUE (course_id)
);

CREATE INDEX IF NOT EXISTS idx_lms_course_teacher_teacher_id
  ON lms_course_teacher_assignments (teacher_id);

ALTER TABLE lms_chat_sessions
  ADD COLUMN IF NOT EXISTS conversation_type VARCHAR(30)
    NOT NULL DEFAULT 'mentor_student',
  ADD COLUMN IF NOT EXISTS teacher_id UUID;

ALTER TABLE lms_chat_sessions
  ALTER COLUMN student_id DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conname = 'lms_chat_sessions_teacher_fk'
       AND conrelid = 'lms_chat_sessions'::regclass
  ) THEN
    ALTER TABLE lms_chat_sessions
      ADD CONSTRAINT lms_chat_sessions_teacher_fk
      FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE RESTRICT
      NOT VALID;
  END IF;
END $$;

ALTER TABLE lms_chat_sessions
  VALIDATE CONSTRAINT lms_chat_sessions_teacher_fk;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conname = 'lms_chat_sessions_participants_chk'
       AND conrelid = 'lms_chat_sessions'::regclass
  ) THEN
    ALTER TABLE lms_chat_sessions
      ADD CONSTRAINT lms_chat_sessions_participants_chk
      CHECK (
        (
          conversation_type = 'mentor_student'
          AND student_id IS NOT NULL
          AND teacher_id IS NULL
        )
        OR
        (
          conversation_type = 'mentor_teacher'
          AND student_id IS NULL
          AND teacher_id IS NOT NULL
        )
      ) NOT VALID;
  END IF;
END $$;

ALTER TABLE lms_chat_sessions
  VALIDATE CONSTRAINT lms_chat_sessions_participants_chk;

CREATE UNIQUE INDEX IF NOT EXISTS uq_lms_chat_sessions_mentor_teacher
  ON lms_chat_sessions (mentor_id, teacher_id, course_id)
  WHERE conversation_type = 'mentor_teacher';

CREATE INDEX IF NOT EXISTS idx_lms_chat_sessions_teacher
  ON lms_chat_sessions (teacher_id)
  WHERE conversation_type = 'mentor_teacher';

CREATE INDEX IF NOT EXISTS idx_lms_chat_sessions_type_course
  ON lms_chat_sessions (conversation_type, course_id);

COMMIT;

-- Preflight:
--   SELECT column_name, data_type, is_nullable
--     FROM information_schema.columns
--    WHERE table_schema = 'public'
--      AND table_name = 'lms_chat_sessions'
--    ORDER BY ordinal_position;
--
--   SELECT COUNT(*) AS invalid_existing_sessions
--     FROM lms_chat_sessions
--    WHERE mentor_id IS NULL OR student_id IS NULL;
--
-- Verification:
--   SELECT to_regclass('public.lms_course_teacher_assignments');
--
--   SELECT column_name, data_type, is_nullable, column_default
--     FROM information_schema.columns
--    WHERE table_schema = 'public'
--      AND table_name = 'lms_chat_sessions'
--      AND column_name IN ('student_id', 'teacher_id', 'conversation_type')
--    ORDER BY column_name;
--
--   SELECT conname, convalidated
--     FROM pg_constraint
--    WHERE conrelid = 'public.lms_chat_sessions'::regclass
--      AND conname IN (
--        'lms_chat_sessions_teacher_fk',
--        'lms_chat_sessions_participants_chk'
--      );
--
-- Rollback strategy:
--   Prefer rolling application code back while leaving these additive objects
--   in place. Destructive rollback is intentionally omitted because messages
--   may already reference mentor/teacher sessions after deployment.
