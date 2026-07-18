# Production recovery runbook

This runbook is based on the read-only inspection of `backup2.backup` dated
2026-07-18. The archive is the production schema/data reference for this
recovery. It must remain outside Git.

## Backup identity

- Format: PostgreSQL custom (`PGDMP`)
- Source PostgreSQL: 17.4
- `pg_dump`: 17.6
- Size: 130,344 bytes
- SHA-256:
  `725b3333b66af4c5966e7d06fd9b2584e80e0c8adfb444aa617c1f66582fc596`
- Database name recorded by the archive: `academydqtl_db`
- Schema: `public`
- Extension: `pgcrypto`
- Views, triggers, and RLS policies in the backup: none

Run the repeatable, connection-free audit with:

```bash
PG_RESTORE=/path/to/pg_restore npm run audit:backup -- backup2.backup
```

Exit code `2` means the archive was read successfully but data or physical-file
issues were reported. Exit code `1` means the audit itself failed.

## Production data map

| Table | Rows | Purpose and principal relationships |
| --- | ---: | --- |
| `users` | 109 | UUID account identity; 107 users and 2 admins |
| `users_info` | 80 | Profile keyed to `users.id`; 29 accounts do not yet have a profile |
| `courses` | 16 | Legacy commerce catalogue; UUID PK, unique public `href` assumption |
| `enrollments` | 87 | Real commerce enrollment, unique `(user_id, course_id)` |
| `cart` | 98 | Pending/completed orders; course references are UUID arrays |
| `processed_refnums` | 25 | SEP replay guard; text RefNum PK and UUID cart reference |
| `discount` | 14 | Percent discounts, limits, expiry, and usage counters |
| `certificates` | 21 | Certificate relationship to profile and commerce course |
| `otp_by_phone` | 182 | Hashed OTP attempts and expiry; uses `pgcrypto` |
| `blog_posts`, `blog_reviews` | 0, 0 | Public blog and moderated reviews |
| `media` | 0 | Public media metadata; no recoverable image objects in the backup |
| `lms_courses` | 1 | Separate LMS catalogue; linked optionally to one commerce course |
| `lms_chapters` | 2 | LMS chapter hierarchy |
| `lms_enrollments` | 0 | LMS access, separate from commerce enrollments |
| Remaining `lms_*` tables | 0 | Lessons, files, progress, RBAC, tasks, submissions, mentoring, and chat |

There are 26 tables and 635 rows in total. All normal foreign keys tested
without orphans, including the single `lms_courses.commerce_course_id` value.
No tested uniqueness assumption had duplicates.

The complete table inventory is:

```text
blog_posts, blog_reviews, cart, certificates, courses, discount, enrollments,
lms_chapter_files, lms_chapters, lms_chat_messages, lms_chat_sessions,
lms_courses, lms_enrollments, lms_lessons, lms_mentor_notes,
lms_mentor_sessions, lms_mentor_student_assignments, lms_progress,
lms_task_submissions, lms_tasks, lms_teacher_chapter_assignments, media,
otp_by_phone, processed_refnums, users, users_info
```

The archive also contains five sequences, 30 indexes, 40 non-FK constraints,
41 foreign keys, and three enums:

- `cart_status`: `pending`, `completed`
- `course_status`: `soon`, `finished`, `archived`, `active`, `inactive`
- `enrollment_progress`: `learning`, `signed in`, `completed`

Database functions are `add_to_cart`, `create_otp`, `get_all_courses`,
`get_course`, `get_pending_cart`, `get_user_info`, two `insert_user_info`
overloads, `remove_from_cart`, and `verify_otp`. Application call signatures
match the backup. Migration 019 updates the otherwise-unused public course
functions so their legacy `students` key contains only
`display_student_count`.

Legacy account, course, cart, enrollment, OTP, and payment timestamps generally
use `timestamp with time zone`; most LMS/blog tables use `timestamp without time
zone`. Identifier relationships are UUID in the real database. Archive objects
are owned by `postgres`; production should restore with ownership appropriate
to its managed database role rather than assuming that owner name exists.

Cart course IDs are arrays and therefore have no ordinary FK. The backup has:

- 7 missing course references in `cart.courses_id`
- 2 missing course references in `cart.locked_courses_id`
- 3 affected pending carts
- 4 affected completed carts

Do not delete or rewrite these rows automatically. Pending carts need an
administrator to identify whether to remove the unavailable item, restore the
deleted course record from an older verified backup, or cancel the cart.

Non-personal identifiers for the affected backup rows:

| Cart UUID | Status | Missing source | Missing course UUID |
| --- | --- | --- | --- |
| `3a2f1ec4-3c18-446d-84bd-7edd81556964` | completed | `courses_id` | `1c6e9aa6-0912-4aea-945b-921a111b2ced` |
| `7e2f5bb3-74f7-48b9-a53b-1b46ddf456ba` | completed | `courses_id` | `1c6e9aa6-0912-4aea-945b-921a111b2ced` |
| `c5c1cf34-e0d3-4a15-85f2-463dd1cb91cb` | completed | `courses_id` | `37e7eff8-bbea-4eea-b13d-a06182066d0d` |
| `df751710-b587-43ea-9d2e-624e137e14db` | completed | `courses_id` | `37e7eff8-bbea-4eea-b13d-a06182066d0d` |
| `0f881328-56f7-4975-bfe7-699b38a109df` | pending | both arrays | `0a63386d-0cf9-44d0-836b-e68621c39614` |
| `ecaf2877-92ce-454b-90fe-199b8343083b` | pending | both arrays | `0a63386d-0cf9-44d0-836b-e68621c39614` |
| `edd245f0-b7cf-457d-b848-a4cb8e445471` | pending | `courses_id` | `0a63386d-0cf9-44d0-836b-e68621c39614` |

Re-check the live database without selecting user/profile data:

```sql
WITH refs AS (
  SELECT c.uuid, c.status, 'courses_id'::text AS source, course_id
  FROM public.cart c
  CROSS JOIN LATERAL unnest(COALESCE(c.courses_id, ARRAY[]::uuid[])) course_id
  UNION ALL
  SELECT c.uuid, c.status, 'locked_courses_id', course_id
  FROM public.cart c
  CROSS JOIN LATERAL unnest(COALESCE(c.locked_courses_id, ARRAY[]::uuid[])) course_id
)
SELECT refs.uuid, refs.status, refs.source, refs.course_id
FROM refs
LEFT JOIN public.courses course ON course.id = refs.course_id
WHERE course.id IS NULL
ORDER BY refs.status, refs.uuid, refs.source;
```

For a pending cart, first determine whether a bank token/payment is in flight.
If the business owner approves removing unavailable courses, use a guarded
transaction like the following for one reviewed cart. Inspect the result and
replace `ROLLBACK` with `COMMIT` only after approval:

```sql
BEGIN;

SELECT uuid, status, pay, courses_id, locked_courses_id
FROM public.cart
WHERE uuid = '<reviewed-pending-cart-uuid>'::uuid
FOR UPDATE;

UPDATE public.cart c
SET courses_id = ARRAY(
      SELECT id
      FROM unnest(c.courses_id) id
      WHERE EXISTS (SELECT 1 FROM public.courses course WHERE course.id = id)
    ),
    locked_courses_id = NULL,
    discount_code = NULL,
    total = (
      SELECT COALESCE(SUM(course.price), 0)
      FROM public.courses course
      WHERE course.id = ANY(c.courses_id)
    ),
    updated_at = NOW()
WHERE c.uuid = '<reviewed-pending-cart-uuid>'::uuid
  AND c.status = 'pending'
  AND c.pay IS NULL;

SELECT uuid, status, pay, courses_id, locked_courses_id, total
FROM public.cart
WHERE uuid = '<reviewed-pending-cart-uuid>'::uuid;

ROLLBACK;
```

Completed carts must remain unchanged as historical payment evidence.

## Migration compatibility matrix

| Database object | `backup2` | Previous migrations | Code expectation | Required action |
| --- | --- | --- | --- | --- |
| Legacy base schema | Present | No baseline | Required everywhere | Preserve; migrations remain an upgrade chain |
| Course public fields | Absent | Added by 018 | Required by public/admin course queries | Apply 018 before code deployment |
| `media` | Present, empty | Absent | Legacy URLs work; metadata is compatible | 019 creates table/columns/FKs if absent |
| Course/blog/LMS image IDs | Present, all null | Absent | Optional fallback metadata | 019 adds without changing URL values |
| LMS-commerce link | Present and valid | Absent | Tavana and receipt flow require it | 019 adds column, unique index, validated FK |
| LMS user IDs | UUID with user FKs | 015 may create varchar | UUID values/casts assumed | 019 safely converts or aborts on invalid values |
| LMS status constraint | Present | Not guaranteed by 015 | Three statuses assumed | 019 adds and validates |
| `processed_refnums.cart_uuid` | UUID | 002 creates text | Receipt passes a cart UUID | 019 safely converts text values or aborts |
| Payment timestamp name | `created_at` | 002 creates `processed_at` | Not selected by code | Preserve either legacy name |
| Enrollment indexes | Missing in backup | 001 intends them | Reporting filters by user/course | 019 creates missing indexes |
| Cart array integrity | 9 orphan references | Not enforced | Payment requires every item | Code guards plus 019 delete trigger |
| 007-014 versus 015 | Production objects exist | Overlapping paths | One LMS schema | Choose one path, never both as required steps |

Migration 004 is absent. Do not renumber historical files.

## Deployment compatibility gate

The updated application is **not compatible with the unmodified backup2 schema**
because all public/admin commerce-course queries select
`display_student_count` and `display_course_date`, which are absent from the
backup. Migration 018 is therefore a required manual migration-before-code
deployment.

Migration 019 is a recommended production reconciliation step after 018. The
objects its runtime paths need (`media`, LMS UUID relationships, and
`commerce_course_id`) are already present in backup2, so deployment against
this specific production schema does not technically depend on 019. It adds
missing indexes, database-level cart deletion protection, migration-chain
consistency, and legacy public-function protection.

## Image and storage findings

All 16 commerce `thumbnail_url` values use `/images/courses/...`, which matches
the upload route and `CourseImage`. Fourteen files exist in the repository.
These physical files are missing:

- `/images/courses/tavana.jpg`
- `/images/courses/negotiation-ec4557a6.jpg`
- `/images/courses/negotiation-1d495122.jpg` (reported by the later production
  deployment and not present in the older backup)
- `/images/courses/signs/customer-managment.jpeg`
- `/images/lms/courses/tavana.jpg`

The database cannot restore them: `media` has zero rows and all image-ID fields
are null. Keep the database references until a verified file backup or
administrator-approved replacement is available.

The versioned negotiation filename and LMS course upload directory match
runtime-upload ignore rules, so Git would not have deployed those objects. The
Tavana commerce image and missing signature have no matching Git history and
are absent locally, but their exact original loss mechanism cannot be proven
from the repository. No blog image can be evaluated because production has no
blog rows. Private LMS file/submission/chat tables are also empty, so their
physical objects cannot be assessed from this backup.

Teacher signatures use two supported legacy formats: complete
`/images/courses/signs/...` URLs and basename identifiers that resolve to
`/images/courses/signs/<name>.jpg`. Two signature values are shared by multiple
courses. The upload endpoint therefore preserves old signature files when one
course is edited.

Committed images remain under `process.cwd()/public/images`. New runtime images
are written below `FARTAK_PUBLIC_UPLOAD_DIR`; private LMS files use
`FARTAK_PRIVATE_STORAGE_DIR`. Both runtime roots must be persistent and backed
up together with PostgreSQL. The compatibility resolver checks the committed
tree and upload disk for legacy `/images/...` database values.

### Cart and image regression recovery

The cart API returns available course objects even when a pending cart also
contains a deleted UUID. It returns HTTP 409 with status `unavailable`, the
available `res` array, and `unavailableCourseIds`; the dashboard displays those
available courses while disabling checkout. Empty, unauthenticated, and server
failure responses are separate states. No cart row is changed.

Course, LMS, blog, and signature rendering uses `/api/public-image` as a
central compatibility boundary. It validates the category and path, checks
both committed assets and the upload disk, validates the file signature, and
returns the committed lightweight placeholder immediately when the source is
missing or corrupt. Correct images remain eligible for Next Image optimization.

For an existing Runflare disk mounted at `/app/public/images`, use this
transition:

1. Snapshot the old disk.
2. Create and mount a new disk at `/app/public/uploads`.
3. Copy runtime course images to `/app/public/uploads/courses`, signatures to
   `/app/public/uploads/courses/signs`, blog images to
   `/app/public/uploads/blog`, and LMS banners to
   `/app/public/uploads/lms/courses`.
4. Verify non-zero sizes, signatures, exact filename case, and ownership.
5. Deploy with `FARTAK_PUBLIC_UPLOAD_DIR=/app/public/uploads`.
6. Verify both legacy `/images/...` and new `/uploads/...` records.
7. Remove the old `/app/public/images` mount only after the new deployment is
   healthy. The committed `public/images` tree will then be visible again.

## Dependency security

The recovery pins Next.js and `eslint-config-next` to 15.5.18 and overrides
Next's bundled PostCSS to 8.5.10, resolving the advisories present in the
previous lockfile. The unused `shadcn` scaffolding CLI dependency was removed;
the generated UI components and `components.json` remain in place.

The final full `npm audit` reports one high-severity direct dependency:
`xlsx@0.18.5`. npm does not provide a fixed registry release. Fartak uses this
package only to generate administrator-requested exports from database values;
it does not parse uploaded workbooks. Replacing the export implementation
remains a separate required security task.

## Safe local restore

The helper only permits loopback hosts, requires a database name beginning with
`fartak_backup_`, and never drops an existing database:

```bash
PG_BIN=/path/to/postgresql/bin \
PGPASSWORD='<local-password>' \
npm run restore:backup:local -- \
  --archive backup2.backup \
  --database fartak_backup_analysis_20260718 \
  --host 127.0.0.1 \
  --user postgres
```

If creation or restore fails, the script does not clean or overwrite anything.
Remove a failed local analysis database only after manually confirming its name.

## Production backup and migration procedure

Run these from a controlled operator machine with PostgreSQL client 17 or newer.
Do not place the output inside the repository.

```bash
mkdir -p "$HOME/fartak-backups"
BACKUP="$HOME/fartak-backups/fartak-pre-recovery-$(date +%Y%m%d-%H%M%S).backup"
pg_dump "$DATABASE_URL" \
  --format=custom \
  --no-owner \
  --file="$BACKUP"
pg_restore --list "$BACKUP" >/dev/null
sha256sum "$BACKUP"
```

Before migration 018:

```sql
SELECT current_database(), current_user, version();

SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'courses'
  AND column_name IN ('display_student_count', 'display_course_date')
ORDER BY column_name;

SELECT COUNT(*) AS courses,
       MIN(students) AS minimum_legacy_students,
       MAX(students) AS maximum_legacy_students
FROM public.courses;
```

Before migration 019:

```sql
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (
    (table_name = 'processed_refnums' AND column_name = 'cart_uuid')
    OR
    (table_name LIKE 'lms_%'
      AND column_name IN (
        'user_id', 'teacher_id', 'mentor_id', 'student_id',
        'assigned_by', 'uploaded_by', 'sender_id', 'graded_by'
      ))
  )
ORDER BY table_name, column_name;

SELECT COUNT(*) AS invalid_commerce_links
FROM public.lms_courses lms
LEFT JOIN public.courses commerce ON commerce.id = lms.commerce_course_id
WHERE lms.commerce_course_id IS NOT NULL
  AND commerce.id IS NULL;
```

In pgAdmin, select the cloud database, open **Tools → Query Tool**, run the
`current_database()` check, then use **File → Open** to load migration 018.
Execute the entire file once and require a final `COMMIT` in the Messages tab.
Run its post-verification queries before loading and executing migration 019 in
the same manner. Do not paste either migration into a build/start command, and
do not execute only a selected fragment of a migration.

Record pre-migration counts:

```sql
SELECT 'users' AS table_name, COUNT(*) FROM users
UNION ALL SELECT 'users_info', COUNT(*) FROM users_info
UNION ALL SELECT 'courses', COUNT(*) FROM courses
UNION ALL SELECT 'enrollments', COUNT(*) FROM enrollments
UNION ALL SELECT 'cart', COUNT(*) FROM cart
UNION ALL SELECT 'processed_refnums', COUNT(*) FROM processed_refnums
UNION ALL SELECT 'lms_courses', COUNT(*) FROM lms_courses
UNION ALL SELECT 'lms_enrollments', COUNT(*) FROM lms_enrollments;
```

Apply required migration 018 before deploying the dependent code. Apply
recommended migration 019 immediately afterward in the same reviewed
maintenance window:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f migrations/018_course_display_information.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f migrations/019_production_schema_recovery.sql
```

Re-run the counts and verify:

```sql
SELECT column_name
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'courses'
  AND column_name IN ('display_student_count', 'display_course_date');

SELECT conname, convalidated
FROM pg_constraint
WHERE conname IN (
  'lms_courses_commerce_course_fk',
  'lms_courses_status_chk',
  'courses_hero_image_id_fkey'
);

SELECT c.uuid, c.status
FROM cart c
WHERE EXISTS (
  SELECT 1
  FROM unnest(COALESCE(c.courses_id, ARRAY[]::uuid[])) course_id
  LEFT JOIN courses course ON course.id = course_id
  WHERE course.id IS NULL
);
```

The last query contains production identifiers; retain its result only in the
restricted incident record.

## Runflare service configuration

Use a Next.js/Node service with Node.js 22 and service root `/app`. The runtime
is declared in `.nvmrc` and `package.json`. Build with:

```bash
npm ci && npm run build
```

Start with:

```bash
npm start
```

Configure the health check as:

```text
GET /api/health
Expected status: 200
Expected JSON status: ok
```

Runflare disks require absolute paths. With Runflare's standard `/app` service
root, attach persistent disks at:

- `/app/public/uploads`
- `/app/private-storage`

Set `FARTAK_PUBLIC_UPLOAD_DIR=/app/public/uploads` and
`FARTAK_PRIVATE_STORAGE_DIR=/app/private-storage`. Do not mount a disk over
`/app/public/images`; doing so hides bundled assets. Before removing an older
`/app/public/images` mount, copy surviving runtime files into the corresponding
subdirectories below `/app/public/uploads`, verify them, and then unmount the
old disk. Existing `/images/...` database values do not need to be rewritten.
If the service root is not `/app`, obtain it with `pwd` and use
`<pwd>/public/uploads` and `<pwd>/private-storage`.

Required environment:

- `DATABASE_URL`
- `JWT_SECRET`
- `MELIPAYAMAK_OTP_TOKEN`
- `SEP_TERMINAL_ID`
- `SEP_CALLBACK_URL`
- `SPOTPLAYER_KEY`
- `FARTAK_PUBLIC_UPLOAD_DIR`
- `FARTAK_PRIVATE_STORAGE_DIR`
- `NEXT_PUBLIC_LMS_ENABLED`
- `NODE_ENV=production`

Set the SEP callback exactly as registered in the SEP merchant portal:

```text
SEP_CALLBACK_URL=https://academy.fartaksfp.com/api/receipt
```

This is server-only runtime configuration read during payment initialization.
It is not derived from request headers and is not embedded in the client build.
Restart or redeploy the Runflare service after changing it so the running Node
process receives the new value.

Optional environment:

- `PORT` (normally injected by Runflare)

`PG_BIN` and `PG_RESTORE` are local recovery-tool settings and must not be
configured on the application service.

Deploy from the repository root:

```bash
runflare deploy
runflare restart
runflare logs -f
```

## Smoke test and rollback

After deployment, verify login/OTP, profile load, public course list/detail,
admin course edit, cart, discount, SEP token creation in a non-charging test
path, receipt idempotency, enrollments, certificates, Tavana/LMS course load,
chapters, files, task submissions, mentor/chat authorization, and public image
URLs. Confirm public course pages display only the configured public student
count and date.

Rollback application code using Runflare's previous deployment. Migration 019
is additive and should remain in place. If a migration fails, its transaction
rolls back. Do not restore the pre-migration database over a live database. A
full database restore is an incident procedure: stop writes, create a separate
database from the backup, validate it, then switch `DATABASE_URL` only after
explicit approval. Restore the matching public/private storage snapshot with
the matching database snapshot.
