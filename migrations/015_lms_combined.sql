-- =============================================================================
-- Migration 015: LMS Combined — single-file production script
-- Consolidates migrations 007–014 into one idempotent, transactional file.
-- =============================================================================
--
-- PRE-FLIGHT (run these queries first, do NOT skip):
--
--   1. Confirm users.id type so you know whether VARCHAR(64) is compatible:
--        SELECT column_name, data_type, character_maximum_length
--          FROM information_schema.columns
--         WHERE table_name = 'users' AND column_name = 'id';
--
--   2. Confirm no unexpected role values exist:
--        SELECT DISTINCT role FROM users;
--      If values other than 'user' or 'admin' appear, fix them before running.
--
--   3. Confirm pgcrypto/gen_random_uuid() is available (PostgreSQL 13+ built-in;
--      for PG 12 or earlier run: CREATE EXTENSION IF NOT EXISTS "pgcrypto"; first):
--        SELECT gen_random_uuid();
--
-- EXECUTION:
--   psql "$DATABASE_URL" -f migrations/015_lms_combined.sql
--   OR:
--   node scripts/run-migration.cjs 015_lms_combined.sql
--
-- =============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Extend users.role to include 'teacher' and 'mentor'
--    (sourced from migration 007, step 1)
-- ---------------------------------------------------------------------------

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conname  = 'users_role_check'
       AND conrelid = 'users'::regclass
  ) THEN
    ALTER TABLE users DROP CONSTRAINT users_role_check;
  END IF;
END $$;

ALTER TABLE users
  ADD CONSTRAINT users_role_check
  CHECK (role IN ('user', 'admin', 'teacher', 'mentor'));

CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

-- ---------------------------------------------------------------------------
-- 2. Ensure users_info has an email column
--    (used by mentor student detail page — may already exist in production)
-- ---------------------------------------------------------------------------

ALTER TABLE users_info
  ADD COLUMN IF NOT EXISTS email VARCHAR(255);

-- ---------------------------------------------------------------------------
-- 3. lms_courses
--    Core: migration 007 step 2 | Instructor columns: migration 009
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS lms_courses (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            VARCHAR(255)  NOT NULL,
  title           VARCHAR(255)  NOT NULL,
  title_en        VARCHAR(255),
  description     TEXT,
  image           VARCHAR(500),
  status          VARCHAR(20)   NOT NULL DEFAULT 'draft',
  price           NUMERIC(12,0) NOT NULL DEFAULT 0,
  instructor_name VARCHAR(255),
  instructor_bio  TEXT,
  created_at      TIMESTAMP     NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMP     NOT NULL DEFAULT NOW(),
  UNIQUE (slug)
);

CREATE INDEX IF NOT EXISTS idx_lms_courses_slug   ON lms_courses (slug);
CREATE INDEX IF NOT EXISTS idx_lms_courses_status ON lms_courses (status);

-- Idempotent column additions — no-op if the table was just created above
ALTER TABLE lms_courses
  ADD COLUMN IF NOT EXISTS instructor_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS instructor_bio  TEXT,
  ADD COLUMN IF NOT EXISTS image           VARCHAR(500),
  ADD COLUMN IF NOT EXISTS price           NUMERIC(12,0) NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------------
-- 4. lms_chapters
--    (migration 007, step 3)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS lms_chapters (
  id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id   UUID         NOT NULL REFERENCES lms_courses (id) ON DELETE CASCADE,
  title       VARCHAR(255) NOT NULL,
  description TEXT,
  order_index INTEGER      NOT NULL DEFAULT 0,
  created_at  TIMESTAMP    NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lms_chapters_course_id ON lms_chapters (course_id);

-- ---------------------------------------------------------------------------
-- 5. lms_lessons
--    (migration 007, step 4)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS lms_lessons (
  id           UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id   UUID         NOT NULL REFERENCES lms_chapters (id) ON DELETE CASCADE,
  title        VARCHAR(255) NOT NULL,
  content      TEXT,
  order_index  INTEGER      NOT NULL DEFAULT 0,
  duration_min INTEGER,
  created_at   TIMESTAMP    NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lms_lessons_chapter_id ON lms_lessons (chapter_id);

-- ---------------------------------------------------------------------------
-- 6. lms_enrollments
--    (migration 007, step 5)
--    user_id is VARCHAR(64) to be agnostic of users.id type (UUID string or int string).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS lms_enrollments (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     VARCHAR(64) NOT NULL,
  course_id   UUID        NOT NULL REFERENCES lms_courses (id) ON DELETE CASCADE,
  enrolled_at TIMESTAMP   NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_lms_enrollments_user_id   ON lms_enrollments (user_id);
CREATE INDEX IF NOT EXISTS idx_lms_enrollments_course_id ON lms_enrollments (course_id);

-- ---------------------------------------------------------------------------
-- 7. lms_teacher_chapter_assignments
--    (migration 008, step 1)
--    Enforces one teacher per chapter via UNIQUE(chapter_id).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS lms_teacher_chapter_assignments (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id  VARCHAR(64) NOT NULL,
  chapter_id  UUID        NOT NULL REFERENCES lms_chapters (id) ON DELETE CASCADE,
  assigned_by VARCHAR(64) NOT NULL,
  assigned_at TIMESTAMP   NOT NULL DEFAULT NOW(),
  UNIQUE (chapter_id)
);

CREATE INDEX IF NOT EXISTS idx_lms_tca_teacher_id ON lms_teacher_chapter_assignments (teacher_id);
CREATE INDEX IF NOT EXISTS idx_lms_tca_chapter_id ON lms_teacher_chapter_assignments (chapter_id);

-- ---------------------------------------------------------------------------
-- 8. lms_mentor_student_assignments
--    (migration 008, step 2)
--    One mentor per student per course via UNIQUE(student_id, course_id).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS lms_mentor_student_assignments (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id   VARCHAR(64) NOT NULL,
  student_id  VARCHAR(64) NOT NULL,
  course_id   UUID        NOT NULL REFERENCES lms_courses (id) ON DELETE CASCADE,
  assigned_by VARCHAR(64) NOT NULL,
  assigned_at TIMESTAMP   NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_lms_msa_mentor_id  ON lms_mentor_student_assignments (mentor_id);
CREATE INDEX IF NOT EXISTS idx_lms_msa_student_id ON lms_mentor_student_assignments (student_id);
CREATE INDEX IF NOT EXISTS idx_lms_msa_course_id  ON lms_mentor_student_assignments (course_id);

-- ---------------------------------------------------------------------------
-- 9. lms_chapter_files
--    (migration 010)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS lms_chapter_files (
  id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id  UUID         NOT NULL REFERENCES lms_chapters (id) ON DELETE CASCADE,
  name        VARCHAR(255) NOT NULL,
  url         VARCHAR(500) NOT NULL,
  mime_type   VARCHAR(100),
  size_bytes  BIGINT,
  uploaded_by VARCHAR(64)  NOT NULL,
  uploaded_at TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lms_chapter_files_chapter_id ON lms_chapter_files (chapter_id);

-- Rename created_at → uploaded_at if a previous run used that name.
-- The files API route references uploaded_at in SELECT and ORDER BY.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name   = 'lms_chapter_files'
       AND column_name  = 'created_at'
  ) THEN
    ALTER TABLE lms_chapter_files RENAME COLUMN created_at TO uploaded_at;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 10. lms_progress
--     (migration 011)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS lms_progress (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      VARCHAR(64) NOT NULL,
  lesson_id    UUID        NOT NULL REFERENCES lms_lessons (id) ON DELETE CASCADE,
  completed_at TIMESTAMP   NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_lms_progress_user_id   ON lms_progress (user_id);
CREATE INDEX IF NOT EXISTS idx_lms_progress_lesson_id ON lms_progress (lesson_id);

-- ---------------------------------------------------------------------------
-- 11. lms_chat_sessions
--     (migration 012, step 1)
--     One thread per mentor-student-course triple.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS lms_chat_sessions (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id  VARCHAR(64) NOT NULL,
  student_id VARCHAR(64) NOT NULL,
  course_id  UUID        NOT NULL REFERENCES lms_courses (id) ON DELETE CASCADE,
  created_at TIMESTAMP   NOT NULL DEFAULT NOW(),
  UNIQUE (mentor_id, student_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_lms_chat_sessions_mentor  ON lms_chat_sessions (mentor_id);
CREATE INDEX IF NOT EXISTS idx_lms_chat_sessions_student ON lms_chat_sessions (student_id);

-- ---------------------------------------------------------------------------
-- 12. lms_chat_messages
--     (migration 012, step 2)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS lms_chat_messages (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID        NOT NULL REFERENCES lms_chat_sessions (id) ON DELETE CASCADE,
  sender_id  VARCHAR(64) NOT NULL,
  content    TEXT,
  file_url   VARCHAR(500),
  file_name  VARCHAR(255),
  is_read    BOOLEAN     NOT NULL DEFAULT false,
  created_at TIMESTAMP   NOT NULL DEFAULT NOW(),
  CHECK (content IS NOT NULL OR file_url IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_lms_chat_messages_session
  ON lms_chat_messages (session_id, created_at);

CREATE INDEX IF NOT EXISTS idx_lms_chat_messages_unread
  ON lms_chat_messages (session_id, is_read)
  WHERE is_read = false;

-- ---------------------------------------------------------------------------
-- 13. lms_tasks
--     (migration 013, step 1)
-- ---------------------------------------------------------------------------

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

-- ---------------------------------------------------------------------------
-- 14. lms_task_submissions
--     (migration 013, step 2)
--     UNIQUE(task_id, student_id) supports upsert on resubmission.
--     score CHECK: NULL passes implicitly (NULL >= 0 evaluates to NULL, not FALSE).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS lms_task_submissions (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id      UUID        NOT NULL REFERENCES lms_tasks (id) ON DELETE CASCADE,
  student_id   VARCHAR(64) NOT NULL,
  content      TEXT,
  file_url     VARCHAR(500),
  file_name    VARCHAR(255),
  status       VARCHAR(20) NOT NULL DEFAULT 'submitted'
                 CHECK (status IN ('submitted', 'reviewing', 'graded', 'returned')),
  score        INT         CHECK (score >= 0),
  feedback     TEXT,
  graded_by    VARCHAR(64),
  submitted_at TIMESTAMP   NOT NULL DEFAULT NOW(),
  graded_at    TIMESTAMP,
  UNIQUE (task_id, student_id),
  CHECK (content IS NOT NULL OR file_url IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_lms_task_submissions_task    ON lms_task_submissions (task_id);
CREATE INDEX IF NOT EXISTS idx_lms_task_submissions_student ON lms_task_submissions (student_id);

-- ---------------------------------------------------------------------------
-- 15. lms_mentor_notes
--     (migration 014, step 1)
--     Single living document per mentor-student pair; upserted on save.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS lms_mentor_notes (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id  VARCHAR(64) NOT NULL,
  student_id VARCHAR(64) NOT NULL,
  content    TEXT        NOT NULL DEFAULT '',
  updated_at TIMESTAMP   NOT NULL DEFAULT NOW(),
  UNIQUE (mentor_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_lms_mentor_notes_mentor ON lms_mentor_notes (mentor_id);

-- ---------------------------------------------------------------------------
-- 16. lms_mentor_sessions
--     (migration 014, step 2)
--     course_id is nullable (sessions can be general, not course-specific).
--     ON DELETE SET NULL requires course_id to not have a NOT NULL constraint.
--     duration_min CHECK: NULL passes implicitly.
-- ---------------------------------------------------------------------------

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

CREATE INDEX IF NOT EXISTS idx_lms_mentor_sessions_mentor
  ON lms_mentor_sessions (mentor_id);

CREATE INDEX IF NOT EXISTS idx_lms_mentor_sessions_mentor_student
  ON lms_mentor_sessions (mentor_id, student_id);

-- ---------------------------------------------------------------------------
-- 17. Seed data — minimal bootstrap records (all idempotent)
-- ---------------------------------------------------------------------------

INSERT INTO lms_courses (id, slug, title, status, price, instructor_name)
VALUES (
  'aaaaaaaa-0000-0000-0000-000000000001',
  'sample-course',
  'دوره نمونه',
  'published',
  0,
  'مدرس نمونه'
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO lms_chapters (id, course_id, title, order_index)
VALUES (
  'bbbbbbbb-0000-0000-0000-000000000001',
  'aaaaaaaa-0000-0000-0000-000000000001',
  'فصل اول',
  0
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO lms_lessons (id, chapter_id, title, order_index)
VALUES (
  'cccccccc-0000-0000-0000-000000000001',
  'bbbbbbbb-0000-0000-0000-000000000001',
  'درس اول',
  0
)
ON CONFLICT (id) DO NOTHING;

-- To enroll a real user, promote roles, or assign teachers/mentors, run after
-- this migration completes (replace placeholder IDs with real users.id values):
--
--   UPDATE users SET role = 'teacher' WHERE phone = '+98XXXXXXXXXX';
--   UPDATE users SET role = 'mentor'  WHERE phone = '+98XXXXXXXXXX';
--
--   INSERT INTO lms_enrollments (user_id, course_id)
--   VALUES ('<real-user-id>', 'aaaaaaaa-0000-0000-0000-000000000001')
--   ON CONFLICT (user_id, course_id) DO NOTHING;
--
--   INSERT INTO lms_teacher_chapter_assignments (teacher_id, chapter_id, assigned_by)
--   VALUES ('<teacher-id>', 'bbbbbbbb-0000-0000-0000-000000000001', '<admin-id>')
--   ON CONFLICT (chapter_id) DO NOTHING;
--
--   INSERT INTO lms_mentor_student_assignments (mentor_id, student_id, course_id, assigned_by)
--   VALUES ('<mentor-id>', '<student-id>', 'aaaaaaaa-0000-0000-0000-000000000001', '<admin-id>')
--   ON CONFLICT (student_id, course_id) DO NOTHING;

COMMIT;

-- =============================================================================
-- POST-MIGRATION VERIFICATION
-- =============================================================================
-- Run these queries after COMMIT to confirm success:
--
--   -- All 14 LMS tables present:
--   SELECT tablename FROM pg_tables
--    WHERE schemaname = 'public' AND tablename LIKE 'lms_%'
--    ORDER BY tablename;
--   -- Expected 14 rows.
--
--   -- Role constraint updated:
--   SELECT pg_get_constraintdef(oid)
--     FROM pg_constraint
--    WHERE conname = 'users_role_check';
--   -- Must show: 'teacher' and 'mentor'.
--
--   -- All foreign keys present:
--   SELECT tc.table_name, kcu.column_name, ccu.table_name AS references
--     FROM information_schema.table_constraints tc
--     JOIN information_schema.key_column_usage kcu
--       ON tc.constraint_name = kcu.constraint_name
--     JOIN information_schema.constraint_column_usage ccu
--       ON ccu.constraint_name = tc.constraint_name
--    WHERE tc.constraint_type = 'FOREIGN KEY'
--      AND tc.table_name LIKE 'lms_%'
--    ORDER BY tc.table_name;
-- =============================================================================
