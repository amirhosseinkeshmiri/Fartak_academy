# LMS access policy

## Sources of truth

| Decision | Source |
| --- | --- |
| Commerce purchase history | `enrollments` |
| Pending purchase | `cart` |
| Student LMS access | `lms_enrollments` |
| Student chapter access | LMS enrollment plus course/chapter ancestry |
| Teacher instructional access | `lms_teacher_chapter_assignments` |
| Mentor/student access | exact `lms_mentor_student_assignments` row |
| Current mentor/student chat | exact live assignment plus session participants |
| Historical student chat | student participant identity; read-only |
| Mentor/teacher chat | current mentor/course plus `lms_course_teacher_assignments` |
| Administrator access | authenticated `admin` role |

Commerce enrollment never substitutes for LMS enrollment. An LMS enrollment can
exist without commerce history and still grants the learning workspace.

## Role and resource matrix

| Resource | Student | Teacher | Mentor | Administrator |
| --- | --- | --- | --- | --- |
| Courses/chapters | enrolled course | assigned chapter only | assigned student/course where needed | allowed |
| Tasks/files | enrolled course and ancestry | assigned chapter | exact assigned course | allowed |
| Submission/revision | own | assigned chapter | assigned student/course | allowed |
| Mentor/student chat | own current or historical | none | exact current assignment | inspect only |
| Mentor/teacher chat | none | current communication teacher | current course | inspect only |
| Notes/sessions | none | none | exact current student/course | administrative paths only |

The communication teacher grants chat participation only. It grants no chapter,
task, submission, file, student-list, or gradebook access.

## Ancestry and data scope

Multi-identifier routes validate `course → chapter → task → submission →
revision`. Course Workspace mutations additionally validate `commerce course →
linked LMS course → chapter/task/assignment`. Cross-resource substitutions are
denied without disclosing whether the substituted resource exists.

## Enrollment and course states

`lms_enrollments` remains the student access source. The current schema has no
enrollment lifecycle status, so course publication status is not an independent
revocation mechanism. Removing the LMS enrollment removes future student
access. Commerce purchase history alone grants no LMS access. Courses without
chapters remain accessible with an empty-content state; broken commerce/LMS
links must show a support state rather than fabricate access.

## Chat and attachment policy

Current mentor/student chat requires the exact live mentor, student, and course
assignment. Former mentors lose list, read, poll, send, read-marking, and
attachment access. Students retain read-only history. Administrators may inspect
without impersonation. Mentor/teacher chat separately requires both the current
mentor/course relationship and current communication teacher.

Task, submission, revision, and attachment access follows the same ancestry and
ownership relationship as the parent resource.

## Route and denial conventions

- Pages redirect unauthenticated users to login and otherwise use a safe
  not-found or role landing page.
- APIs use safe structured `401`, `403`, or `404` responses without raw SQL,
  paths, exception text, or existence details.
- Server actions return stable result codes and never report a zero-row mutation
  as success.
- Legacy GET pages may redirect internally; mutation routes are not redirected.
- Private authorization results are not persistently cached.

## Known schema limitations and future migration candidates

- LMS enrollments have no active/revoked lifecycle field.
- Mentor notes are keyed by mentor/student, not mentor/student/course. Access is
  course-authorized, but content is shared for that mentor/student pair.
- Historical mentor sessions may have a null course. New course-specific writes
  require a course; unscoped rows are excluded from current-assignment lists.
- Course publication status is not an access-revocation mechanism.

Possible future migrations require separate product approval: enrollment
lifecycle state, course-scoped mentor-note uniqueness, and mandatory course
references for new mentor sessions.
