-- Migration 022: LMS course delivery schedule
-- Additive only. Run manually against an approved non-production database
-- after review. Application mutations update updated_at explicitly.

BEGIN;

CREATE TABLE IF NOT EXISTS lms_course_schedule_items (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id        UUID NOT NULL
    REFERENCES lms_courses (id) ON DELETE CASCADE,
  chapter_id       UUID
    REFERENCES lms_chapters (id) ON DELETE SET NULL,
  teacher_id       UUID
    REFERENCES users (id) ON DELETE SET NULL,
  title            VARCHAR(255) NOT NULL,
  description      TEXT,
  starts_at        TIMESTAMPTZ NOT NULL,
  ends_at          TIMESTAMPTZ NOT NULL,
  delivery_type    VARCHAR(20) NOT NULL,
  location         VARCHAR(500),
  meeting_url      TEXT,
  status           VARCHAR(20) NOT NULL DEFAULT 'draft',
  sort_order       INTEGER NOT NULL DEFAULT 0,
  rescheduled_from TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT lms_schedule_title_not_blank
    CHECK (BTRIM(title) <> ''),
  CONSTRAINT lms_schedule_time_order
    CHECK (ends_at > starts_at),
  CONSTRAINT lms_schedule_sort_order_nonnegative
    CHECK (sort_order >= 0),
  CONSTRAINT lms_schedule_delivery_type_chk
    CHECK (delivery_type IN ('in_person', 'online', 'hybrid')),
  CONSTRAINT lms_schedule_status_chk
    CHECK (
      status IN (
        'draft',
        'scheduled',
        'completed',
        'cancelled',
        'rescheduled'
      )
    )
);

CREATE INDEX IF NOT EXISTS idx_lms_schedule_course_start_order
  ON lms_course_schedule_items (course_id, starts_at, sort_order);

CREATE INDEX IF NOT EXISTS idx_lms_schedule_course_status_start
  ON lms_course_schedule_items (course_id, status, starts_at);

CREATE INDEX IF NOT EXISTS idx_lms_schedule_chapter_start
  ON lms_course_schedule_items (chapter_id, starts_at)
  WHERE chapter_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_lms_schedule_teacher_start
  ON lms_course_schedule_items (teacher_id, starts_at)
  WHERE teacher_id IS NOT NULL;

COMMIT;

-- Verification after an approved non-production run:
--   \d+ lms_course_schedule_items
--   SELECT indexname FROM pg_indexes
--    WHERE tablename = 'lms_course_schedule_items'
--    ORDER BY indexname;
