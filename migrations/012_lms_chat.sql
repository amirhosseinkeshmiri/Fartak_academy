-- Migration 012: LMS Chat — mentor ↔ student messaging
-- MANUAL EXECUTION REQUIRED:
--   psql "$DATABASE_URL" -f migrations/012_lms_chat.sql
-- Requires migrations 007–011 to have been run first.

-- ============================================================
-- STEP 1 — Chat sessions (one per mentor-student-course triple)
-- ============================================================
CREATE TABLE IF NOT EXISTS lms_chat_sessions (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id   VARCHAR(64) NOT NULL,
  student_id  VARCHAR(64) NOT NULL,
  course_id   UUID        NOT NULL REFERENCES lms_courses (id) ON DELETE CASCADE,
  created_at  TIMESTAMP   NOT NULL DEFAULT NOW(),
  UNIQUE (mentor_id, student_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_lms_chat_sessions_mentor   ON lms_chat_sessions (mentor_id);
CREATE INDEX IF NOT EXISTS idx_lms_chat_sessions_student  ON lms_chat_sessions (student_id);

-- ============================================================
-- STEP 2 — Messages within a session
-- ============================================================
CREATE TABLE IF NOT EXISTS lms_chat_messages (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  UUID        NOT NULL REFERENCES lms_chat_sessions (id) ON DELETE CASCADE,
  sender_id   VARCHAR(64) NOT NULL,
  content     TEXT,
  file_url    VARCHAR(500),
  file_name   VARCHAR(255),
  is_read     BOOLEAN     NOT NULL DEFAULT false,
  created_at  TIMESTAMP   NOT NULL DEFAULT NOW(),
  -- At least one of content or file_url must be present (checked in application layer).
  CHECK (content IS NOT NULL OR file_url IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_lms_chat_messages_session   ON lms_chat_messages (session_id, created_at);
CREATE INDEX IF NOT EXISTS idx_lms_chat_messages_unread    ON lms_chat_messages (session_id, is_read) WHERE is_read = false;

-- ============================================================
-- MANUAL STEPS AFTER RUNNING THIS FILE
-- ============================================================
-- Verify tables exist:
--   \dt lms_chat_sessions
--   \dt lms_chat_messages
