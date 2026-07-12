-- Migration 017: LMS program identity
-- Purpose:
--   Add a lightweight, reusable program marker to LMS courses so Tavana
--   can be scoped without creating a parallel LMS/course system.
--
-- Safety:
--   - Non-destructive.
--   - Adds a nullable column only.
--   - Does not change existing LMS behavior unless rows are explicitly marked.

ALTER TABLE lms_courses
  ADD COLUMN IF NOT EXISTS program_key VARCHAR(50);

CREATE INDEX IF NOT EXISTS idx_lms_courses_program_key
  ON lms_courses (program_key);

-- If the production Tavana course already uses one of these canonical slugs,
-- mark it automatically. If not, run a manual update after confirming the
-- official course id:
--
--   UPDATE lms_courses
--      SET program_key = 'tavana'
--    WHERE id = '<official-tavana-course-id>';
--
UPDATE lms_courses
   SET program_key = 'tavana'
 WHERE slug IN ('tavana', 'toana')
   AND program_key IS NULL;
