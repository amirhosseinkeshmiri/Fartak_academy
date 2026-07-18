-- Migration 018: Public course date and student count
--
-- The legacy commerce course catalogue uses `courses`; LMS courses and
-- `lms_enrollments` are intentionally outside this migration.
--
-- Existing public values are preserved by backfilling from the legacy
-- `students` column and the course record's creation date. The legacy column is
-- retained for backwards compatibility, but the application no longer uses it
-- for public display.

BEGIN;

SET LOCAL search_path = public, pg_catalog;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '5min';

ALTER TABLE courses
  ADD COLUMN IF NOT EXISTS display_student_count INTEGER,
  ADD COLUMN IF NOT EXISTS display_course_date DATE;

UPDATE courses
   SET display_student_count = LEAST(
     GREATEST(COALESCE(students, 0), 0),
     2147483647
   )::integer
 WHERE display_student_count IS NULL;

UPDATE courses
   SET display_student_count = 0
 WHERE display_student_count < 0;

UPDATE courses
   SET display_course_date = COALESCE(created_at::date, CURRENT_DATE)
 WHERE display_course_date IS NULL;

ALTER TABLE courses
  ALTER COLUMN display_student_count SET DEFAULT 0,
  ALTER COLUMN display_student_count SET NOT NULL,
  ALTER COLUMN display_course_date SET DEFAULT CURRENT_DATE,
  ALTER COLUMN display_course_date SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conname = 'courses_display_student_count_nonnegative'
       AND conrelid = 'courses'::regclass
  ) THEN
    ALTER TABLE courses
      ADD CONSTRAINT courses_display_student_count_nonnegative
      CHECK (display_student_count >= 0);
  END IF;
END $$;

COMMIT;

-- Post-migration verification:
--
-- SELECT id, students, display_student_count, created_at, display_course_date
--   FROM courses
--  ORDER BY created_at DESC;
--
-- Locking:
--   ALTER TABLE briefly takes an ACCESS EXCLUSIVE lock. The backup contains
--   only 16 course rows, but execute this migration in a maintenance window.
--   lock_timeout makes the transaction fail instead of waiting indefinitely.
--
-- Rollback:
--   A failed execution rolls back automatically. After a successful execution,
--   prefer rolling back application code while leaving these additive columns
--   in place. Dropping them would discard administrator-edited display values.
