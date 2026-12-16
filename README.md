Last deployment test: 2026-07-18
# Fartak Academy

Fartak Academy is a Persian, right-to-left training and course-commerce
application. It includes a public course catalogue and blog, user accounts,
shopping-cart and SEP payment flows, certificates, SpotPlayer licence delivery,
an administration panel, and a separate LMS for courses, chapters, lessons,
tasks, submissions, progress, mentoring, and chat.

The legacy commerce course system (`courses` and `enrollments`) and the LMS
course system (`lms_courses` and `lms_enrollments`) are separate data models.

## Technology stack

- Next.js 15 App Router and React 19
- TypeScript
- PostgreSQL through `node-postgres` (`pg`); there is no ORM
- Tailwind CSS 4 and shadcn/Radix UI components
- JWT session cookies implemented with `jose`
- Zustand and React Hook Form for client-side state and forms
- Saman Electronic Payment (SEP) gateway
- SpotPlayer licence API
- Local filesystem storage for public images and private LMS files

## Prerequisites

- Node.js compatible with Next.js 15
- npm
- PostgreSQL
- A writable persistent filesystem for production uploads
- SEP merchant credentials when payment is enabled
- A SpotPlayer API key when licence delivery is enabled

## Local setup

```bash
git clone <repository-url>
cd <repository-directory>
npm ci
cp .env.example .env.local
npm run dev
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.example .env.local
npm.cmd run dev
```

Fill in `.env.local` before starting the application. Never commit that file.

## Environment variables

The complete template is in [`.env.example`](.env.example).

- `DATABASE_URL`, `JWT_SECRET`, and `SEP_TERMINAL_ID` are treated as required by
  the current environment validation.
- `APP_ORIGIN` is the server-only canonical public origin used by administrator
  mutation checks behind a reverse proxy. Set it to the exact public HTTPS
  origin without a path; when absent, validated `X-Forwarded-Host` and
  `X-Forwarded-Proto` headers are used before the direct request host.
- `MELIPAYAMAK_OTP_TOKEN` is required for sending login OTP messages.
- `SEP_CALLBACK_URL` is server-only runtime configuration used when payment
  initialization requests a SEP token. Production must set it to
  `https://academy.fartaksfp.com/api/receipt`, exactly matching the address
  registered with SEP. After changing it in Runflare, restart or redeploy the
  service so new application processes receive the value.
- `SPOTPLAYER_KEY` is required for SpotPlayer licence creation.
- `NEXT_PUBLIC_LMS_ENABLED` controls LMS navigation and is public build-time
  configuration, not a secret.
- `FARTAK_PRIVATE_STORAGE_DIR` selects the persistent private LMS storage root.
- `FARTAK_PUBLIC_UPLOAD_DIR` selects the persistent public-upload root.
- `NODE_ENV` is normally managed by Next.js.

## Verification and production build

```bash
npm ci
npm run lint
npx tsc --noEmit
npm run build
npm start
```

Focused contract tests are available through `npm run test:focused`.

## Database migrations

Migrations are stored in `migrations/` and must be reviewed and backed up before
being applied. They contain schema changes only; database data dumps do not
belong in Git.

This repository does **not** currently contain a clean baseline migration for
the original legacy tables such as `users`, `courses`, `enrollments`, `cart`,
and `discount`. Therefore, the numbered files are an upgrade chain for an
existing Fartak database, not a complete empty-database bootstrap.

For an existing legacy database, use this order:

1. `001_add_role_and_improvements.sql`
2. `002_payment_security.sql`
3. `003_discount_code_in_cart.sql`
4. `005_add_gender_to_insert_user_info.sql`
5. `006_blog.sql`
6. Choose exactly one LMS setup path:
   - run `007` through `014` in numeric order, or
   - run the consolidated `015_lms_combined.sql`
7. `016_schema_reconciliation.sql`
8. `017_lms_program_key.sql`
9. `018_course_display_information.sql`
10. `019_production_schema_recovery.sql`
11. `020_lms_course_teacher_chat.sql`

Migration `004` does not exist in the repository. Migration `015` intentionally
consolidates `007`–`014`; it is not an additional migration to run after them.

The safest execution path is direct `psql`, because several SQL files manage
their own transactions:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f migrations/018_course_display_information.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f migrations/019_production_schema_recovery.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f migrations/020_lms_course_teacher_chat.sql
```

Always take and verify an external database backup first. Apply required
migrations before deploying application code that depends on their columns.
Migration 020 is the deployment gate for course-level teacher assignment and
mentor/teacher chat; it is additive, performs no inferred assignment backfill,
and must be applied after migration 019.
For the production schema represented by `backup2`, migration 018 is the
mandatory deployment gate; migration 019 is the recommended reconciliation
step and must run only after 018. Neither migration is run automatically.
The production recovery matrix, safe backup inspection/local restore commands,
Runflare disk paths, deployment sequence, and rollback procedure are documented
in [`docs/production-recovery.md`](docs/production-recovery.md).

## Storage

### Committed public assets

Fonts, logos, seeded course images, blog images, certificate artwork, and other
application-owned static assets under `public/` are committed to Git.

### Runtime public uploads

Committed course, signature, blog, and LMS banner assets remain under:

- `public/images/courses/`
- `public/images/courses/signs/`
- `public/images/blog/`
- `public/images/lms/courses/`

New uploads are written under `FARTAK_PUBLIC_UPLOAD_DIR`, with matching
`courses/`, `courses/signs/`, `blog/`, and `lms/courses/` subdirectories.
Mount the Runflare disk at `/app/public/uploads`, not `/app/public/images`;
mounting over the latter hides committed assets. Existing `/images/...`
database URLs remain supported by the centralized compatibility resolver.

### Private LMS storage

Chapter documents, task attachments, immutable submission-revision files, and
chat attachments are stored beneath
`FARTAK_PRIVATE_STORAGE_DIR`. The local fallback is `private-storage/`, which is
ignored by Git. Production must use persistent, backed-up storage that is not
served directly as a public directory.

The database and persistent files must be backed up together so file metadata
and stored objects remain consistent.

### LMS instructional ownership

`lms_teacher_chapter_assignments` is the instructional authorization source.
Each chapter has zero or one assigned teacher, while one teacher may own several
chapters. Removing the assignment immediately revokes future chapter, task,
submission, file, and gradebook access; existing grades, feedback, files, and
`graded_by` references remain unchanged. Assignment-change history is not
durable because the current schema has no ownership audit table.

`lms_course_teacher_assignments` is a separate communication relationship. Its
administrator-facing name is «مسئول ارتباط آموزشی دوره» and it grants chat
participation only. It must never grant chapter content, student, task,
submission, or gradebook access.

### LMS mentor communication

`lms_mentor_student_assignments` is the live authorization source for
mentor–student communication. Its unique student/course relationship means a
student has at most one current mentor in a course. Assigning or replacing a
mentor also ensures the exact mentor/student/course chat session in the same
transaction. Existing exact relationships reuse their session.

Mentors may list, read, send, mark read, and access attachments only while that
exact assignment remains current. Students retain read-only access to former
conversations, and administrators may inspect them without sending as either
participant. Historical sessions and messages are preserved; a replacement
mentor receives a separate session and never inherits the previous mentor’s
message history. `mentor_teacher` conversations remain separately authorized by
the current mentor/course and communication-teacher relationships.

The production convention is a persistent volume mounted at
`/app/private-storage` and selected with
`FARTAK_PRIVATE_STORAGE_DIR=/app/private-storage`. The Node service account must
be able to create, rename, read, and remove files below `lms/files`,
`lms/submissions`, `lms/chat`, `lms/task-files`,
`lms/submission-revisions`, `lms/.tmp`, and `lms/.trash`. Prefer directories
owned by the service account with mode `0700` and files with mode `0600`; do not
make this tree web-accessible. The volume and its backup must survive process
and deployment restarts.

Assignment uploads accept PDF, DOC, DOCX, XLS, XLSX, ZIP, PNG, and JPG/JPEG,
up to 50 MiB. The server rejects empty files, unsafe names, path separators,
dangerous double extensions, unsupported extensions, and browser MIME values
that conflict with the extension. Malware scanning and file-signature
inspection remain future hardening.

For a read-only orphan report against an approved non-production database and
its matching storage snapshot, run:

```bash
LMS_STORAGE_AUDIT_CONFIRM=I_UNDERSTAND_NON_PRODUCTION \
  npm run audit:lms-private-storage
```

The report compares chapter files, task files, current submissions, immutable
revisions, and chat messages. It deliberately does not delete anything. Review
both orphan candidates and missing references, take a coordinated database and
storage backup, and only then plan any manual cleanup in a separate reviewed
operation.

## Deployment

No Dockerfile, Docker Compose file, Nginx configuration, CI/CD workflow, Vercel
project file, or process-manager configuration is committed. The repository
currently supports a standard Node deployment:

1. Clone or fetch the reviewed Git revision.
2. Create the production environment file or inject environment variables.
3. Attach writable persistent storage for public uploads and private LMS files.
4. Back up PostgreSQL and apply pending migrations.
5. Run `npm ci`.
6. Run `npm run build`.
7. Start with `npm start` behind the platform's HTTPS reverse proxy.
8. Verify login, uploads, payment callback routing, and SpotPlayer licensing.

Infrastructure configuration must be supplied by the deployment platform and
documented separately when it is introduced.

## Security and repository policy

- Never commit `.env` files, credentials, private keys, or merchant secrets.
- Never commit production database backups or data dumps.
- Never commit `private-storage/` or private uploaded files.
- Do not commit runtime-generated public uploads without explicit review.
- Keep schema migrations and `package-lock.json` committed.
- Store database backups outside the repository with encryption and access
  controls.
- If a secret or production data dump enters Git history, removing the current
  file is insufficient: clean or replace the history before pushing, and rotate
  any exposed credentials.
