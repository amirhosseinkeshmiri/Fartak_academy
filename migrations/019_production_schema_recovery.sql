-- Migration 019: production schema recovery
--
-- Reconciles the repository migration chain with the schema captured in the
-- 2026-07-18 production backup. This migration is additive and idempotent:
-- it does not delete application rows or replace legacy image URL columns.
--
-- Required order:
--   018_course_display_information.sql
--   019_production_schema_recovery.sql

BEGIN;

SET LOCAL search_path = public, pg_catalog;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '5min';

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Media metadata exists in production even though legacy URL columns remain
-- the application's primary image source.
CREATE TABLE IF NOT EXISTS media (
  id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name   VARCHAR(255) NOT NULL,
  file_url    VARCHAR(500) NOT NULL,
  storage_key VARCHAR(500),
  alt_text    VARCHAR(255),
  mime_type   VARCHAR(100),
  size_bytes  BIGINT,
  visibility  VARCHAR(20)  NOT NULL DEFAULT 'public',
  owner_type  VARCHAR(50),
  owner_id    UUID,
  created_at  TIMESTAMP    NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMP    NOT NULL DEFAULT NOW()
);

ALTER TABLE courses
  ADD COLUMN IF NOT EXISTS hero_image_id UUID;

ALTER TABLE blog_posts
  ADD COLUMN IF NOT EXISTS image_id UUID;

ALTER TABLE lms_courses
  ADD COLUMN IF NOT EXISTS image_id UUID,
  ADD COLUMN IF NOT EXISTS commerce_course_id UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'courses_hero_image_id_fkey'
       AND conrelid = 'courses'::regclass
  ) THEN
    ALTER TABLE courses
      ADD CONSTRAINT courses_hero_image_id_fkey
      FOREIGN KEY (hero_image_id) REFERENCES media(id) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'blog_posts_image_id_fkey'
       AND conrelid = 'blog_posts'::regclass
  ) THEN
    ALTER TABLE blog_posts
      ADD CONSTRAINT blog_posts_image_id_fkey
      FOREIGN KEY (image_id) REFERENCES media(id) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'lms_courses_image_id_fkey'
       AND conrelid = 'lms_courses'::regclass
  ) THEN
    ALTER TABLE lms_courses
      ADD CONSTRAINT lms_courses_image_id_fkey
      FOREIGN KEY (image_id) REFERENCES media(id) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'lms_courses_commerce_course_fk'
       AND conrelid = 'lms_courses'::regclass
  ) THEN
    ALTER TABLE lms_courses
      ADD CONSTRAINT lms_courses_commerce_course_fk
      FOREIGN KEY (commerce_course_id) REFERENCES courses(id)
      ON UPDATE RESTRICT ON DELETE RESTRICT NOT VALID;
  END IF;
END $$;

ALTER TABLE courses VALIDATE CONSTRAINT courses_hero_image_id_fkey;
ALTER TABLE blog_posts VALIDATE CONSTRAINT blog_posts_image_id_fkey;
ALTER TABLE lms_courses VALIDATE CONSTRAINT lms_courses_image_id_fkey;
ALTER TABLE lms_courses VALIDATE CONSTRAINT lms_courses_commerce_course_fk;

CREATE UNIQUE INDEX IF NOT EXISTS uq_lms_courses_commerce_course_id
  ON lms_courses (commerce_course_id)
  WHERE commerce_course_id IS NOT NULL;

-- Migration 015 used VARCHAR(64) for LMS user references. Production uses UUID
-- consistently. Conversion aborts the transaction if a non-UUID value exists.
DO $$
DECLARE
  target record;
  current_type text;
BEGIN
  FOR target IN
    SELECT *
      FROM (VALUES
        ('lms_chapter_files', 'uploaded_by'),
        ('lms_chat_messages', 'sender_id'),
        ('lms_chat_sessions', 'mentor_id'),
        ('lms_chat_sessions', 'student_id'),
        ('lms_enrollments', 'user_id'),
        ('lms_mentor_notes', 'mentor_id'),
        ('lms_mentor_notes', 'student_id'),
        ('lms_mentor_sessions', 'mentor_id'),
        ('lms_mentor_sessions', 'student_id'),
        ('lms_mentor_student_assignments', 'mentor_id'),
        ('lms_mentor_student_assignments', 'student_id'),
        ('lms_mentor_student_assignments', 'assigned_by'),
        ('lms_progress', 'user_id'),
        ('lms_task_submissions', 'student_id'),
        ('lms_task_submissions', 'graded_by'),
        ('lms_teacher_chapter_assignments', 'teacher_id'),
        ('lms_teacher_chapter_assignments', 'assigned_by')
      ) AS columns_to_reconcile(table_name, column_name)
  LOOP
    SELECT data_type
      INTO current_type
      FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = target.table_name
       AND column_name = target.column_name;

    IF current_type IS NOT NULL AND current_type <> 'uuid' THEN
      BEGIN
        EXECUTE format(
          'ALTER TABLE %I ALTER COLUMN %I TYPE UUID USING NULLIF(%I::text, '''')::uuid',
          target.table_name,
          target.column_name,
          target.column_name
        );
      EXCEPTION WHEN invalid_text_representation THEN
        RAISE EXCEPTION
          'Cannot safely convert %.% to UUID; a non-UUID value exists',
          target.table_name,
          target.column_name;
      END;
    END IF;
  END LOOP;
END $$;

-- Align payment replay metadata with the production UUID relationship. The
-- legacy created_at/processed_at timestamp name is intentionally not renamed.
DO $$
DECLARE
  current_type text;
BEGIN
  SELECT data_type
    INTO current_type
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND table_name = 'processed_refnums'
     AND column_name = 'cart_uuid';

  IF current_type IS NOT NULL AND current_type <> 'uuid' THEN
    BEGIN
      ALTER TABLE processed_refnums
        ALTER COLUMN cart_uuid TYPE UUID USING cart_uuid::uuid;
    EXCEPTION WHEN invalid_text_representation THEN
      RAISE EXCEPTION
        'Cannot safely convert processed_refnums.cart_uuid to UUID';
    END;
  END IF;
END $$;

-- Add the user foreign keys present in production. They are created NOT VALID
-- first so PostgreSQL can report existing bad rows before validation.
DO $$
DECLARE
  fk record;
BEGIN
  FOR fk IN
    SELECT *
      FROM (VALUES
        ('lms_chapter_files_uploaded_by_fk', 'lms_chapter_files', 'uploaded_by'),
        ('lms_chat_messages_sender_fk', 'lms_chat_messages', 'sender_id'),
        ('lms_chat_sessions_mentor_fk', 'lms_chat_sessions', 'mentor_id'),
        ('lms_chat_sessions_student_fk', 'lms_chat_sessions', 'student_id'),
        ('lms_enrollments_user_fk', 'lms_enrollments', 'user_id'),
        ('lms_mentor_notes_mentor_fk', 'lms_mentor_notes', 'mentor_id'),
        ('lms_mentor_notes_student_fk', 'lms_mentor_notes', 'student_id'),
        ('lms_mentor_sessions_mentor_fk', 'lms_mentor_sessions', 'mentor_id'),
        ('lms_mentor_sessions_student_fk', 'lms_mentor_sessions', 'student_id'),
        ('lms_msa_mentor_fk', 'lms_mentor_student_assignments', 'mentor_id'),
        ('lms_msa_student_fk', 'lms_mentor_student_assignments', 'student_id'),
        ('lms_msa_assigned_by_fk', 'lms_mentor_student_assignments', 'assigned_by'),
        ('lms_progress_user_fk', 'lms_progress', 'user_id'),
        ('lms_task_submissions_student_fk', 'lms_task_submissions', 'student_id'),
        ('lms_task_submissions_graded_by_fk', 'lms_task_submissions', 'graded_by'),
        ('lms_tca_teacher_fk', 'lms_teacher_chapter_assignments', 'teacher_id'),
        ('lms_tca_assigned_by_fk', 'lms_teacher_chapter_assignments', 'assigned_by')
      ) AS user_fks(constraint_name, table_name, column_name)
  LOOP
    IF to_regclass('public.' || fk.table_name) IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM pg_constraint
          WHERE conname = fk.constraint_name
            AND conrelid = to_regclass('public.' || fk.table_name)
       ) THEN
      EXECUTE format(
        'ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES users(id) NOT VALID',
        fk.table_name,
        fk.constraint_name,
        fk.column_name
      );
    END IF;
  END LOOP;
END $$;

DO $$
DECLARE
  fk record;
BEGIN
  FOR fk IN
    SELECT conname, conrelid::regclass AS table_name
      FROM pg_constraint
     WHERE contype = 'f'
       AND conname IN (
         'lms_chapter_files_uploaded_by_fk',
         'lms_chat_messages_sender_fk',
         'lms_chat_sessions_mentor_fk',
         'lms_chat_sessions_student_fk',
         'lms_enrollments_user_fk',
         'lms_mentor_notes_mentor_fk',
         'lms_mentor_notes_student_fk',
         'lms_mentor_sessions_mentor_fk',
         'lms_mentor_sessions_student_fk',
         'lms_msa_mentor_fk',
         'lms_msa_student_fk',
         'lms_msa_assigned_by_fk',
         'lms_progress_user_fk',
         'lms_task_submissions_student_fk',
         'lms_task_submissions_graded_by_fk',
         'lms_tca_teacher_fk',
         'lms_tca_assigned_by_fk'
       )
  LOOP
    EXECUTE format(
      'ALTER TABLE %s VALIDATE CONSTRAINT %I',
      fk.table_name,
      fk.conname
    );
  END LOOP;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'lms_courses_status_chk'
       AND conrelid = 'lms_courses'::regclass
  ) THEN
    ALTER TABLE lms_courses
      ADD CONSTRAINT lms_courses_status_chk
      CHECK (status IN ('draft', 'published', 'archived')) NOT VALID;
  END IF;
END $$;

ALTER TABLE lms_courses VALIDATE CONSTRAINT lms_courses_status_chk;

CREATE INDEX IF NOT EXISTS idx_enrollments_user_id
  ON enrollments (user_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_course_id
  ON enrollments (course_id);
CREATE INDEX IF NOT EXISTS idx_cart_user_status
  ON cart (user_id, status);

-- Arrays cannot carry a normal FK. Prevent future course deletion from creating
-- the orphan state observed in backup2; existing history is preserved.
CREATE OR REPLACE FUNCTION prevent_cart_referenced_course_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM cart
     WHERE OLD.id = ANY(COALESCE(courses_id, ARRAY[]::uuid[]))
        OR OLD.id = ANY(COALESCE(locked_courses_id, ARRAY[]::uuid[]))
  ) THEN
    RAISE EXCEPTION
      'Course % is referenced by cart history and cannot be deleted',
      OLD.id
      USING ERRCODE = '23503';
  END IF;
  RETURN OLD;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgname = 'courses_prevent_cart_reference_delete'
       AND tgrelid = 'courses'::regclass
       AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER courses_prevent_cart_reference_delete
      BEFORE DELETE ON courses
      FOR EACH ROW
      EXECUTE FUNCTION prevent_cart_referenced_course_delete();
  END IF;
END $$;

-- Preserve the legacy function result shape while ensuring its public
-- `students` value is the administrator-controlled display count.
CREATE OR REPLACE FUNCTION get_all_courses(p_limit integer DEFAULT NULL)
RETURNS json
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    json_agg(
      json_build_object(
        'id', c.id,
        'title', c.title,
        'description', c.description,
        'teacher', c.teacher,
        'price', c.price,
        'image', c.thumbnail_url,
        'status', c.status,
        'created_at', c.display_course_date,
        'students', c.display_student_count,
        'duration', c.duration,
        'href', c.href
      )
      ORDER BY c.created_at DESC
    ),
    '[]'::json
  )
  FROM (
    SELECT *
      FROM courses
     WHERE is_listed = TRUE
     ORDER BY created_at DESC
     LIMIT p_limit
  ) c;
$$;

CREATE OR REPLACE FUNCTION get_course(p_href text)
RETURNS json
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    (
      SELECT json_build_object(
        'id', c.id,
        'title', c.title,
        'description', c.description,
        'teacher', c.teacher,
        'image', c.thumbnail_url,
        'price', c.price,
        'status', c.status,
        'created_at', c.display_course_date,
        'students', c.display_student_count,
        'duration', c.duration,
        'href', c.href,
        'title_en', c.title_en,
        'sign_href', c.sign_href
      )
      FROM courses c
      WHERE c.href = p_href
        AND c.is_listed = TRUE
      LIMIT 1
    ),
    '{}'::json
  );
$$;

COMMIT;

-- Post-execution verification:
--
-- SELECT conname, convalidated
--   FROM pg_constraint
--  WHERE conname IN (
--    'courses_hero_image_id_fkey',
--    'blog_posts_image_id_fkey',
--    'lms_courses_image_id_fkey',
--    'lms_courses_commerce_course_fk',
--    'lms_courses_status_chk'
--  )
--  ORDER BY conname;
--
-- SELECT indexname
--   FROM pg_indexes
--  WHERE schemaname = 'public'
--    AND indexname IN (
--      'uq_lms_courses_commerce_course_id',
--      'idx_enrollments_user_id',
--      'idx_enrollments_course_id',
--      'idx_cart_user_status'
--    )
--  ORDER BY indexname;
--
-- SELECT tgname
--   FROM pg_trigger
--  WHERE tgrelid = 'public.courses'::regclass
--    AND tgname = 'courses_prevent_cart_reference_delete'
--    AND NOT tgisinternal;
--
-- Locking and rollback:
--   Type conversion is skipped for columns already stored as UUID in backup2.
--   Constraint validation and regular index creation can take locks, so execute
--   in a maintenance window. lock_timeout prevents indefinite waiting.
--   Any failure before COMMIT rolls the entire migration back. After success,
--   prefer leaving these additive compatibility objects in place when rolling
--   application code back; destructive DROP statements are intentionally not
--   supplied because they could remove integrity protection or metadata.
