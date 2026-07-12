-- Migration 008: LMS RBAC — teacher-chapter and mentor-student assignment tables
-- MANUAL EXECUTION REQUIRED:
--   psql "$DATABASE_URL" -f migrations/008_lms_rbac.sql
-- Requires migration 007 to have been run first.

-- ============================================================
-- STEP 1 — Teacher ↔ Chapter assignment
-- One teacher per chapter, enforced by UNIQUE(chapter_id).
-- A teacher may be assigned to many chapters across many courses.
-- ============================================================
CREATE TABLE IF NOT EXISTS lms_teacher_chapter_assignments (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id    VARCHAR(64) NOT NULL,                            -- users.id
  chapter_id    UUID        NOT NULL REFERENCES lms_chapters (id) ON DELETE CASCADE,
  assigned_by   VARCHAR(64) NOT NULL,                            -- admin users.id
  assigned_at   TIMESTAMP   NOT NULL DEFAULT NOW(),
  UNIQUE (chapter_id)                                            -- one teacher per chapter
);

CREATE INDEX IF NOT EXISTS idx_lms_tca_teacher_id  ON lms_teacher_chapter_assignments (teacher_id);
CREATE INDEX IF NOT EXISTS idx_lms_tca_chapter_id  ON lms_teacher_chapter_assignments (chapter_id);

-- ============================================================
-- STEP 2 — Mentor ↔ Student assignment (scoped per course)
-- A mentor can support multiple students; a student can have
-- at most one mentor per course.
-- ============================================================
CREATE TABLE IF NOT EXISTS lms_mentor_student_assignments (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id     VARCHAR(64) NOT NULL,                            -- users.id (role=mentor)
  student_id    VARCHAR(64) NOT NULL,                            -- users.id (role=user)
  course_id     UUID        NOT NULL REFERENCES lms_courses (id) ON DELETE CASCADE,
  assigned_by   VARCHAR(64) NOT NULL,                            -- admin users.id
  assigned_at   TIMESTAMP   NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, course_id)                                 -- one mentor per student per course
);

CREATE INDEX IF NOT EXISTS idx_lms_msa_mentor_id   ON lms_mentor_student_assignments (mentor_id);
CREATE INDEX IF NOT EXISTS idx_lms_msa_student_id  ON lms_mentor_student_assignments (student_id);
CREATE INDEX IF NOT EXISTS idx_lms_msa_course_id   ON lms_mentor_student_assignments (course_id);

-- ============================================================
-- MANUAL STEPS AFTER RUNNING THIS FILE
-- ============================================================
-- Verify tables exist:
--   \dt lms_teacher_chapter_assignments
--   \dt lms_mentor_student_assignments
--
-- Assign a teacher to a chapter (admin action — use the admin API going forward):
--   INSERT INTO lms_teacher_chapter_assignments (teacher_id, chapter_id, assigned_by)
--   VALUES ('<teacher-uuid>', '<chapter-uuid>', '<admin-uuid>');
--
-- Assign a mentor to a student for a course:
--   INSERT INTO lms_mentor_student_assignments (mentor_id, student_id, course_id, assigned_by)
--   VALUES ('<mentor-uuid>', '<student-uuid>', '<course-uuid>', '<admin-uuid>');
