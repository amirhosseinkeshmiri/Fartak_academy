# Fartak Academy Project Handoff

This document records the verified repository state and the relevant work discussed in the preceding Codex conversation. Repository and runtime evidence should take precedence if the project changes after this document is written.

## 1. Project Identity

- **Project:** Fartak Academy (`package.json` name: `fartakedu`, version `0.1.0`).
- **Repository directory:** `/Users/amirkeshmiri/Developer/work/Fartak_academy`.
- **Current branch:** `lms_redesign` (verified 2026-08-08).
- **Current HEAD:** `ed50ffa Update Tavana support copy and FAQ content`.
- **Stack:** Next.js 15.5.18 App Router, React 19.1.0, TypeScript 5, PostgreSQL through `pg` 8.20.0 (no ORM), Tailwind CSS 4, Radix/shadcn-style UI, React Hook Form, Zustand, Valibot, `jose` JWT cookies, Lucide React.
- **Node engine:** `>=22 <25`.
- **Product language/layout:** Persian and right-to-left.
- **External services:** Saman Electronic Payment (SEP), MeliPayamak OTP, SpotPlayer licence API, Runflare deployment/persistent volumes, PostgreSQL.
- **Current local environment limitation:** `DATABASE_URL` is not available to the build process. Production compilation succeeds, but page-data collection stops when database-backed routes are evaluated.
- **Git state at handoff:** only `tsmain.txt` was untracked before creating this file. It appears to describe a different “lingowhiiz” project and must not be incorporated into Fartak work without explicit user direction. `chat.md` itself is newly created by this handoff task.

## 2. Project Goal

Fartak Academy combines a public training-commerce website with a full learning-management system. It supports public course discovery, purchase/cart/SEP payment, receipts, commerce enrollments, certificates, and SpotPlayer delivery, while separately supporting educational course delivery through LMS courses, chapters, lessons, files, progress, tasks, submissions and revisions, teachers, mentors, schedules, and chat.

Two course domains intentionally remain separate:

- Commerce: `courses`, catalogue, cart, checkout, payment, `enrollments`, receipts/certificates, commerce metadata.
- Education: `lms_courses`, `lms_enrollments`, chapters, lessons, progress, tasks, submissions, teacher/mentor relationships, schedule, and communication.

The administration and learner experiences may present these as coherent workspaces, but the underlying database models must not be consolidated without a separately approved migration. Commerce enrollment is purchase history and never substitutes for LMS authorization.

The recent product focus has been Tavana, a public program and LMS course. Tavana registration continues through the existing commerce flow, can apply an Innovation Fund subsidy derived only from persisted authenticated profile data, and then leads enrolled learners into the existing LMS workspace. Public copy, approved Persian wording, navigation order, and FAQ behavior are deliberate product requirements.

Persistent constraints repeated throughout the conversation:

- Never access or mutate production data during development tasks.
- Do not deploy, merge, push, commit, or run migrations unless explicitly requested.
- Preserve payment, receipt, authentication, OTP, pricing, checkout, storage, and public behavior when a task freezes them.
- Authorization is enforced server-side; role-specific navigation is presentation only.
- Preserve separate commerce/LMS data models and established authorization sources.
- Do not expose raw SQL errors, private paths, secrets, or implementation details to users/admins.

## 3. Initial State

At the beginning of the broader conversation, the LMS administration area was described as fragmented, overly custom-built, and difficult to operate. Existing concepts included LMS courses, chapters, lessons, chapter files, enrollments, progress, tasks and submissions, teachers and chapter/course assignments, mentors and mentor groups/sessions/notes, chat, commerce links, and Tavana-specific pages.

The repository already contained both legacy commerce and LMS schemas. The user repeatedly emphasized that public Tavana was broadly acceptable at first, while administrator UX and LMS coherence required substantial work. Later phases expanded the scope to student workspaces, assignment revisions, teacher ownership, mentor communication, access-policy consolidation, schedule management, storage hardening, profile persistence, Tavana checkout continuation, and Innovation Fund pricing.

Some early conversation requests were audit-only and their complete reports are not preserved in this handoff context. Do not assume an audit finding is current unless confirmed in the repository. The Git history is the strongest evidence for implemented phases.

## 4. Work Completed in This Conversation

### Task: Administrator LMS foundation and unified Course Workspace

**Investigation:** The user identified duplicated and technically exposed administration screens around commerce courses and `lms_courses`.

**Decision:** Keep database models separate while giving administrators a coherent workspace and reusable admin shell/design system.

**Implementation/result:** Verified commits include:

- `34a0b87 Finalize responsive admin foundation`
- `e699a9a Add unified course workspace and harden admin mutations`
- `9216378 Complete admin mutation contracts and concurrency safety`
- `1b4d2f8 Polish admin design system and user experience`
- `85a2b58 Harden admin security and production readiness`

The admin Course Workspace and its APIs remain under `app/(admin)/admin/lms/` and `app/api/lms/admin/`. Admin mutations use narrow ancestry/context checks and stable result conventions. The detailed implementation predates the most recent turn; inspect the actual routes and tests before modifying it.

### Task: Repair Tavana Server/Client serialization

**Problem:** Production `/toana` failed with Next.js digest `4126754480`: a React component/function (notably Lucide icon references) crossed from a Server Component into a Client Component.

**Decision:** Preserve `TavanaLandingPage` as a Server Component and pass serializable primitives only; map icon identifiers inside the client component.

**Result:** Commit `5fbafcf Fix Tavana client serialization boundary`. Current `TavanaInteractiveSections.tsx` owns client-side icon mapping. Do not pass icon components, functions, database prototypes, `Date`, `BigInt`, clients, or class instances across this boundary.

### Task: Tavana registration-to-checkout continuation

**Goal:** Connect Tavana public registration to authenticated profile completion, cart creation, and existing payment without redesigning frozen checkout/payment behavior.

**Implementation/result:** Commits `4ea2f88 Connect Tavana registration to checkout flow`, `3628b3a Finalize Tavana checkout and UI updates`.

Important current pieces:

- `features/toana/TavanaRegistrationButton.tsx`
- `features/toana/TavanaCheckoutContinuation.tsx`
- `app/(userDashboard)/dashboard/toana/checkout/page.tsx`
- dedicated `POST /api/cart/tavana` in `app/api/cart/tavana/route.ts`
- `lib/coursePurchaseAvailability.ts`

The dedicated Tavana cart route derives the eligible Tavana course server-side instead of trusting a client-provided course/subsidy flag. The continuation uses an explicit session-storage attempt, then existing cart/payment behavior. Do not authorize LMS access from commerce enrollment.

### Task: Student LMS course/chapter workspace

**Goal:** Consolidate an enrolled learner’s progress, chapters, content/files, assignments/submissions, teachers, mentor, and chat into course/chapter workspaces.

**Implementation/result:** Commit `53d0ec1 Improve student LMS course and chapter workspace` and later scheduling commit `25d6938 Add LMS course scheduling and student timetable`.

Primary routes:

- `/dashboard/lms`
- `/dashboard/lms/[courseSlug]`
- `/dashboard/lms/[courseSlug]/[chapterId]`
- `/dashboard/lms/profile`
- legacy/current chat routes under `/dashboard/lms/chat`

`data-layer/lms/student/getStudentCourseWorkspace.ts` provides bounded workspace data. Student authorization derives from exact `lms_enrollments` plus ancestry.

### Task: Assignment lifecycle and submission revisions

**Goal:** Support tasks, attachments, current submission state, immutable submission revisions, grading, and safe access.

**Implementation/result:** Commit `d92d811 Complete LMS assignment lifecycle and submission revisions`; schema is migration `021_lms_task_files_and_submission_revisions.sql`.

Important modules/routes include `data-layer/lms/tasks/`, `lib/lmsSubmissionPolicy.ts`, `/api/lms/tasks/[taskId]/...`, `/api/lms/submissions/...`, `/api/lms/task-files/[fileId]`, and `/api/lms/submission-revisions/[revisionId]/file`.

### Task: Chapter teacher ownership and mentor communication

**Goal:** Make instructional ownership chapter-specific; preserve separate course communication teacher; provide exact mentor/student/course chat relationships and historical student access.

**Implementation/result:** Commit `3541024 Complete teacher ownership and mentor communication workflows`.

- Instructional authorization: `lms_teacher_chapter_assignments` (zero or one teacher per chapter).
- Communication-only teacher: `lms_course_teacher_assignments`; no instructional access.
- Live mentor relationship: `lms_mentor_student_assignments`, exact mentor/student/course.
- Former mentor loses live access; student retains read-only historical conversation.
- Replacement mentor receives a distinct chat session and no inherited history.

### Task: Consolidate access policies/navigation and IDOR protections

**Goal:** Establish one documented source for each protected decision, remove duplicate dashboard destinations, enforce complete ancestry, and bound teacher/mentor data.

**Implementation/result:** Commit `428ea1f Consolidate LMS access policies and dashboard navigation` plus later runtime hardening `5d89e15 Fix Runflare origin validation and task file controls`.

The current policy is documented in `docs/lms-access-policy.md`. Focused tests cover role relationships and cross-resource substitutions. Do not replace the narrow policy modules with a generic enterprise RBAC framework.

### Task: LMS scheduling

**Goal:** Admin schedule management and delivery status, followed by a student timetable embedded in the course workspace.

**Implementation/result:**

- `7ae8715 Add LMS course schedule management`
- `25d6938 Add LMS course scheduling and student timetable`
- migration `022_lms_course_schedule.sql` defines `lms_course_schedule_items`.

Delivery status codes are `not_scheduled`, `upcoming`, `in_progress`, and `completed`, presented separately from learning progress. Student schedule access still requires exact LMS enrollment.

### Task: Runtime upload/storage audit and hardening

**Confirmed current architecture:** Runtime public uploads are rooted at `FARTAK_PUBLIC_UPLOAD_DIR`; private LMS files are rooted at `FARTAK_PRIVATE_STORAGE_DIR`. Production convention is `/app/private-storage`. `README.md` documents subdirectories, permissions, and backup coupling. `scripts/audit-lms-private-storage.cjs` provides a read-only non-production orphan audit gated by `LMS_STORAGE_AUDIT_CONFIRM=I_UNDERSTAND_NON_PRODUCTION`.

No production storage was accessed during this conversation. If auditing again, inspect all `writeFile`, `mkdir`, streams, temp paths, and path resolvers rather than relying only on this handoff.

### Task: Prevent stuck save states

**Problem:** Some forms appeared to do nothing when an API failed or when `router.refresh()` was treated as mutation completion.

**Decision:** Mutation controls own pending state, release it in `finally`, parse structured responses safely, and call refresh after success without awaiting it as completion.

**Implementation/result:** Commit `1e5e12b Fix stuck save states across admin forms`; shared helpers include `lib/clientMutation.ts` and `features/admin/ui/AdminSubmitButton.tsx`. Tests are in `tests/admin-save-lifecycle.test.ts`.

### Task: `/api/user-info` production 500 and profile UPSERT

**Goal:** Trace the client POST payload, authenticated user ID, validation, and database write; support both existing and missing `users_info` rows; keep safe request-stage logging.

**Current result:** The route and profile client were hardened in commits `960f94e` and `3628b3a`. `app/api/user-info/route.ts` uses a structured POST contract, typed UPSERT behavior, safe request/stage diagnostics, and PostgreSQL code-only logging. Tests verify pending-state release and safe diagnostics. The exact original production PostgreSQL error is not available in this handoff; do not invent it.

### Task: Innovation Fund registration model and automatic 72% subsidy

**Business rule:** A Tavana purchaser pays 28% of the eligible original price only when the authenticated user’s persisted profile satisfies:

```ts
signup_model === INNOVATION_FUND_SIGNUP_MODEL &&
innovation_fund_answer?.trim().length > 0
```

Client-supplied signup model, answer, percentage, price, or eligibility boolean must never grant the subsidy.

**Implementation/result:** Commit `960f94e Add Innovation Fund subsidy and refine Tavana UI`.

- Canonical model/constants: `lib/signupModels.ts`.
- Eligibility lookup: `data-layer/cart/getInnovationFundEligibility.ts`.
- Pricing algorithm/snapshot behavior: `lib/cartPricing.ts`, `data-layer/cart/getCartPricing.ts`.
- Persisted answer column: migration `023_users_info_innovation_fund_answer.sql`.
- Cart quote snapshot: migration `024_cart_price_quote_snapshot.sql`.
- Enforcement spans cart/payment/receipt so the server remains authoritative.

Do not casually change percentage, rounding, snapshot, payment, or receipt behavior. Migrations were present and committed; this conversation did not run them.

### Task: Tavana navigation placement and approved anchors

**Problem:** Section navigation had been near the footer and later a report listed the wrong links.

**Decision:** Render navigation once at route composition level, after the shared fixed header and before the landing hero. Keep normal flow and no sticky/path gating. Use the project Tailwind spacing convention `pt-20`, not an unexplained `75px` arbitrary value.

**Current implementation:**

```text
MainHeader
TavanaSectionNavigation
TavanaLandingPage (hero/content)
Footer
```

Exact navigation model in `features/toana/tavanaSectionNavigationModel.ts`:

1. `معرفی دوره` → `#why-tavana`
2. `مسیر آموزشی` → `#learning-path`
3. `سؤالات متداول` → `#faq`
4. `ثبت‌نام` → `#registration`
5. `ارتباط با ما` → `#contact`

There must be exactly one navigation instance and exactly one of each target ID. Do not reintroduce `#curriculum`, `#mentoring`, or `#syllabus` into the navigation.

### Task: Latest Tavana public copy and FAQ ordering

**Goal:** Replace the prior subsidy marketing sentence and put three approved FAQs first without changing pricing/eligibility behavior.

**Implementation/result:** Commit `ed50ffa Update Tavana support copy and FAQ content`.

The public marketing sentence in both hero and final registration is exactly:

`تا ۹۰ درصد حمایت ویژه صندوق‌ها و شرکت‌های دانش‌بنیان`

The first three FAQs are exactly:

1. `چگونه از حمایت ۹۰ درصدی بهره‌مند شویم؟`
2. `دوره «توانا» برای چه افرادی مناسب است؟`
3. `چگونه مشاوره دریافت کنیم؟`

Their full approved answers live in the static `faqItems` array in `features/toana/TavanaLandingPage.tsx`. Remaining FAQs retain relative order. `ghazal.inif.ir` is visible text linked to `https://ghazal.inif.ir`, using `_blank` and `rel="noopener noreferrer"`. The server passes only strings/plain objects to the client FAQ component.

**Verification at completion:** `git diff --check`, `npx tsc --noEmit`, and lint passed; focused tests passed 271/271. Build compiled and type/lint validation completed, then failed at database-backed page-data collection because `DATABASE_URL` was missing.

## 5. Current Architecture / System State

### Public/commerce

Public routes use the main App Router shell. Commerce courses use `courses`; cart and purchases use `cart` and `enrollments`. Cart price decisions are server-derived and payment/receipt use stored quote/snapshot information. SEP is handled through `app/api/payment/route.ts` and `app/api/receipt/route.ts`. Public uploads are centrally resolved so committed `/images/...` URLs remain compatible while new uploads can live under persistent `/app/public/uploads`.

### Tavana public page

`app/(main)/toana/page.tsx` composes `TavanaSectionNavigation` before the async Server Component `TavanaLandingPage`. The landing page loads public Tavana course/commerce data with `getPublicToanaCourses`, loads session/profile eligibility server-side, calculates display quote, and passes serializable data to client controls. `TavanaInteractiveSections.tsx` owns FAQ interaction and client-only icon/component mapping.

### LMS

Student, teacher, mentor, and admin experiences have separate route groups. Data access uses direct parameterized SQL through `pg`. Student access uses `lms_enrollments`; instructional teachers use chapter assignments; mentors use exact student/course assignments; admins require authenticated `admin` role. Multi-ID access must validate the full ancestry chain.

### Storage

- Static assets: committed under `public/`.
- Runtime public upload root: `FARTAK_PUBLIC_UPLOAD_DIR` (production convention `/app/public/uploads`).
- Private LMS root: `FARTAK_PRIVATE_STORAGE_DIR` (production convention `/app/private-storage`).
- Private files are served only through authorized route handlers, not a public directory.
- Database rows should contain opaque/controlled relative storage keys rather than absolute filesystem paths. Re-audit before changing storage code.

### Authentication and security

Sessions use JWT cookies implemented with `jose`; OTP delivery uses MeliPayamak. Admin mutation origin validation uses `APP_ORIGIN` or validated proxy headers. API errors should be structured and avoid exposing raw database/path details. Frozen tasks repeatedly prohibited auth/session/OTP redesign.

### Deployment

README states there is no committed Dockerfile, Compose, Nginx, CI workflow, Vercel config, or process-manager config. Deployment is a standard Node/Runflare flow with externally supplied environment and persistent volumes. Migration files are an upgrade chain for an existing legacy database, not a clean empty-database bootstrap.

## 6. Important Files and Their Roles

`README.md`
: Authoritative repository overview, local setup, environment names, migration ordering, storage architecture, Runflare production conventions, and deployment notes.

`docs/lms-access-policy.md`
: Current source-of-truth table, role/resource matrix, ancestry rules, chat history rules, denial conventions, and known schema limitations.

`app/(main)/layout.tsx`
: Shared public shell: `MainHeader`, children in `main`, then `Footer`.

`app/(main)/toana/page.tsx`
: Tavana composition and header offset. Navigation must remain before landing content.

`features/toana/TavanaLandingPage.tsx`
: Async server landing page, static FAQ content, current marketing copy, database-derived price/availability, registration/contact sections.

`features/toana/TavanaInteractiveSections.tsx`
: Client interaction for FAQ/legacy syllabus UI; owns icon mapping and external-link rendering. Props must stay serializable.

`features/toana/TavanaSectionNavigation.tsx`
: Non-sticky, RTL, horizontally scrollable section navigation.

`features/toana/tavanaSectionNavigationModel.ts`
: Exact five approved navigation labels/anchors.

`features/toana/TavanaRegistrationButton.tsx`
: Public registration entry behavior.

`features/toana/TavanaCheckoutContinuation.tsx`
: Client continuation from profile/auth state into dedicated Tavana cart/payment flow.

`app/api/cart/tavana/route.ts`
: Dedicated server-derived Tavana cart creation route.

`lib/coursePurchaseAvailability.ts`
: Shared course availability decision used to avoid false “unavailable” behavior.

`app/api/user-info/route.ts`
: Authenticated profile POST/UPSERT, structured response, safe diagnostics.

`lib/signupModels.ts`
: Canonical persisted signup-model values, including Innovation Fund model.

`data-layer/cart/getInnovationFundEligibility.ts`
: Reads persisted profile eligibility for the authenticated user.

`lib/cartPricing.ts`
: Central pricing/Innovation Fund quote calculation. High-risk business code.

`app/api/cart/route.ts`, `app/api/payment/route.ts`, `app/api/receipt/route.ts`
: Commerce mutation and payment lifecycle. Treat as fragile/frozen unless explicitly in scope.

`data-layer/lms/student/getStudentCourseWorkspace.ts`
: Bounded student workspace data.

`data-layer/lms/schedule/lmsCourseSchedule.ts`, `lib/lmsCourseDeliveryStatus.ts`, `lib/lmsScheduleDisplay.ts`
: Schedule persistence/query and derived display status.

`data-layer/lms/assignments/chapterTeacherOwnership.ts`
: Chapter instructional ownership.

`data-layer/lms/assignments/courseTeacherAssignments.ts`
: Communication teacher relationship, not instructional authorization.

`data-layer/lms/assignments/assignMentorToStudent.ts`
: Exact mentor/student/course relationship and chat creation behavior.

`lib/lmsSubmissionPolicy.ts`, `data-layer/lms/tasks/`
: Task, submission, revision, grading, and access behavior.

`migrations/021_lms_task_files_and_submission_revisions.sql`
: Task files and immutable revision schema.

`migrations/022_lms_course_schedule.sql`
: `lms_course_schedule_items` schema.

`migrations/023_users_info_innovation_fund_answer.sql`
: Adds persisted Innovation Fund answer.

`migrations/024_cart_price_quote_snapshot.sql`
: Cart quote snapshot support for authoritative payment pricing.

`tests/tavana-landing.test.ts`
: Tavana copy, anchors/order, FAQ behavior/content, checkout continuation, and frozen-scope regressions.

`tests/cart-pricing.test.ts`, `tests/cart-contract.test.ts`, `tests/payment-receipt.test.ts`
: High-value commerce/subsidy/payment contract coverage.

`tests/lms-access-policy.test.ts` and runtime integration tests
: Authorization, ancestry, role scope, and frozen-system coverage.

`tsmain.txt`
: Untracked, unrelated-looking handoff for a “lingowhiiz” project. It was present before this handoff and was not modified. Ask the user before deleting or repurposing it.

## 7. Important Code-Level Details

### Innovation Fund eligibility

Eligibility is based only on persisted `users_info` data for the authenticated user. The canonical exact model string comes from `INNOVATION_FUND_SIGNUP_MODEL`; never compare against a client-invented variant. A trimmed nonempty `innovation_fund_answer` is required. The discount is 72%, so the payable amount is 28% of the eligible original price. Cart/payment/receipt must agree on the authoritative snapshot.

### Profile save contract

The profile form POSTs to `/api/user-info`. The route authenticates, validates fields, extracts the session user ID, and UPSERTs `users_info`, supporting both existing and missing rows. Expected success shape:

```json
{
  "success": true,
  "message": "اطلاعات با موفقیت ذخیره شد."
}
```

Expected failures use `{ "success": false, "message": "..." }`; raw PostgreSQL errors must never reach the browser. Diagnostic logs may include request ID, user ID, method/stage, and PostgreSQL error code only—not phone/profile values, OTP, cookies, tokens, SQL text, or connection strings.

### LMS access sources

- Student course: exact `lms_enrollments(user_id, course_id)`.
- Student chapter/task/submission/revision: LMS enrollment plus full ancestry and ownership.
- Teacher: `lms_teacher_chapter_assignments`; communication teacher grants no instructional access.
- Mentor: exact current `lms_mentor_student_assignments` for mentor/student/course.
- Admin: authenticated `admin` role.
- Historical mentor chat: former mentor loses access; student participant retains read-only access under historical-session policy.

### Ancestry

Validate `course → chapter → task → submission → revision` when multiple identifiers are received. Admin Course Workspace additionally validates `commerce course → linked LMS course`. Never trust an ID merely because another course ID appears in the URL. Denials should not reveal whether a substituted object exists.

### Server/client serialization

Only strings, numbers, booleans, null, arrays, and plain objects should cross Server → Client. Normalize database values. Tavana FAQ’s optional `externalLink` descriptor contains only `href` and `label`; the client component creates the `<a>`. Lucide component references are resolved inside client code.

### Schedule status

Stable codes and Persian labels:

- `not_scheduled` → `برنامه اعلام نشده`
- `upcoming` → `در انتظار شروع`
- `in_progress` → `در حال برگزاری`
- `completed` → `پایان‌یافته`

Delivery status is operational and separate from learner progress.

### File storage

Private LMS storage must resolve below `FARTAK_PRIVATE_STORAGE_DIR`; production uses `/app/private-storage`. Expected subtrees include `lms/files`, `lms/submissions`, `lms/chat`, `lms/task-files`, `lms/submission-revisions`, `lms/.tmp`, and `lms/.trash`. Assignment uploads accept PDF, DOC/DOCX, XLS/XLSX, ZIP, PNG, JPG/JPEG up to 50 MiB. Current limitations include no malware scan/file-signature inspection.

## 8. Decisions and Rationale

### Keep commerce and LMS schemas separate

**Why:** They represent purchase history and educational delivery respectively, with different lifecycle/authorization needs.

**Alternative rejected:** Table consolidation or speculative migration.

**Consequence:** UI/workspaces may unify presentation, but context resolvers must validate commerce/LMS links.

### Derive access from narrow relationship tables

**Why:** Prevent IDOR and accidental role broadening.

**Alternative rejected:** One generic RBAC helper or role-only checks.

**Consequence:** Pages, actions, and APIs must validate exact resource ancestry and current assignments.

### Keep Tavana landing mostly server-rendered

**Why:** Preserve database query/server architecture and avoid unnecessary client bundles/serialization errors.

**Alternative rejected:** Converting the entire landing page to a Client Component or marking icons/functions `use server`.

**Consequence:** Interactive components accept primitives/plain objects and resolve UI components client-side.

### Dedicated Tavana cart entry

**Why:** Avoid trusting client flags/course IDs and prevent false-unavailable behavior for a server-known Tavana link.

**Alternative rejected:** Client-supplied `isTavana`, discount percentage, modified price, or eligibility flag.

**Consequence:** `/api/cart/tavana` derives the course and availability server-side, then ordinary payment behavior continues.

### Price enforcement across cart/payment/receipt

**Why:** A UI-only discount is insecure and payment-time recomputation can drift.

**Consequence:** Persisted eligibility and quote snapshots are security/business invariants.

### Tavana navigation composition at route level

**Why:** It guarantees header → navigation → hero → footer without duplicating shared shell elements.

**Alternative rejected:** Bottom-of-landing render, sticky/path-gated navigation, duplicate header/footer.

**Consequence:** Keep exactly one instance in `app/(main)/toana/page.tsx` and use `pt-20` for the fixed-header offset.

### FAQ external link represented as data

**Why:** Keep the full approved answer as a string and maintain a serializable Server/Client boundary.

**Alternative rejected:** Passing a React/Link component through FAQ props or displaying a different raw URL.

**Consequence:** The client splits on the exact link label and safely renders the anchor.

## 9. Attempts That Failed / Things Not To Repeat

- **Lucide/React component props across Server → Client:** caused `/toana` production 500 with digest `4126754480`. Use string identifiers/plain data and map components inside the client.
- **Incorrect Tavana navigation report/model:** an intermediate report listed `#curriculum` and `#mentoring`; these are not approved. The current exact five-link model is documented above.
- **Navigation at bottom near footer:** this was confusing and was moved. Do not put it back or duplicate it.
- **Unexplained `75px` header offset:** replaced with the project spacing convention `pt-20`; do not restore the magic number without evidence.
- **Stale subsidy test sentence:** a focused test temporarily expected a misspelled phrase (`صندوق ها`, `شکرت های`). It was corrected and later replaced by the newest approved copy. Do not change public content to satisfy stale tests.
- **Treating `router.refresh()` as mutation completion:** contributed to stuck pending UI. Release pending in `finally`; refresh is post-success revalidation.
- **Build without `DATABASE_URL`:** compilation succeeds, then page-data collection fails on whichever database-backed route Next evaluates first (observed `/api/lms/admin/assignments/course-teacher` and `/api/cart`). This is an environment boundary, not proof of a route regression.
- **Historical frozen-scope tests:** when an explicitly authorized later change touches a formerly frozen file, narrow allowlists may need a file-specific exception. Do not broadly disable or weaken these tests.
- **Pipes can hide exit status:** a command such as `npm run test:focused | rg ...` may exit 0 because `rg` matched failure output. Run the suite directly (or ensure pipefail) when determining pass/fail.

## 10. Bugs / Known Issues

### Missing local `DATABASE_URL` — OPEN / ENVIRONMENT BLOCKER

- **Symptom:** `npm run build` compiles and passes lint/type checks, then fails during “Collecting page data” with `Missing required environment variable: DATABASE_URL`.
- **Cause:** Required environment variable is unavailable in the current local build environment.
- **Status:** Not a code fix in scope. Configure a safe non-production database before runtime verification. Never use production merely to make the build pass.

### Two lint warnings — OPEN / LOW PRIORITY

- `data-layer/lms/courses/getLmsCourses.ts`: `_tc` defined but unused.
- `features/dashboard/profile/hooks/useUserForm.ts`: `useEffect` missing `form` dependency.
- Lint exits successfully with zero errors. These were intentionally not changed during narrowly frozen tasks.

### Schema limitations — OPEN / DOCUMENTED

- LMS enrollments have no active/revoked lifecycle field.
- Mentor notes are keyed mentor/student, not mentor/student/course.
- Historical mentor sessions may have null course.
- Course publication is not an LMS access-revocation mechanism.
- Any migrations addressing these require separate approval.

### Runtime verification of latest Tavana copy/FAQ — UNKNOWN

- Static/type/focused tests pass.
- No browser/runtime database-backed verification was performed after the latest copy commit because the local database environment was unavailable.

### Untracked `tsmain.txt` — OPEN / OWNERSHIP UNKNOWN

- It describes another brand/project and is unrelated to Fartak based on its contents.
- Do not delete, add, or edit it without user direction.

## 11. Tests and Verification Status

Latest known verification after Tavana FAQ/copy work:

- `git diff --check`: passed.
- `npx tsc --noEmit`: passed.
- `npm run lint`: passed with two warnings listed above.
- `npm run test:focused`: passed **271/271**.
- `npm run build`: optimized compilation passed; lint/type validation passed; page-data collection failed only at missing `DATABASE_URL`.
- No claim of production/browser/runtime success was made.
- Integration tests requiring a database were not reported as run in the latest task.

Important test commands/files:

- `npm run test:focused`: broad contract/regression suite.
- `npm run test:admin-integration`: guarded database integration suite.
- `tests/tavana-landing.test.ts`: current public Tavana invariants.
- `tests/cart-pricing.test.ts`: Innovation Fund pricing.
- `tests/cart-contract.test.ts`: server cart/Tavana entry contracts.
- `tests/payment-receipt.test.ts`, `tests/sep-payment.test.ts`: payment/receipt contract.
- LMS policy/assignment/communication/student workspace tests cover ancestry and role scope.

Do not claim runtime authorization validation if `DATABASE_URL` is absent or integration tests skip.

## 12. Commands and Development Workflow

Run from `/Users/amirkeshmiri/Developer/work/Fartak_academy`:

```bash
git status --short
git branch --show-current
git log -3 --oneline
git diff --stat
npm ci
npm run dev
git diff --check
npx tsc --noEmit
npm run lint
npm run test:focused
npm run test:admin-integration
npm run build
npm start
```

Read-only storage audit, approved non-production database/snapshot only:

```bash
LMS_STORAGE_AUDIT_CONFIRM=I_UNDERSTAND_NON_PRODUCTION npm run audit:lms-private-storage
```

Other repository scripts:

- `npm run audit:backup`
- `npm run audit:public-images`
- `npm run restore:backup:local` (potentially state-changing; read its safeguards and obtain authorization first).

Migrations are manual and must not be run casually. Review `README.md` and `docs/production-recovery.md`, take and verify a backup, use a non-production rehearsal, and obtain explicit user authorization.

## 13. Environment / Configuration

Environment variable names found/documented (values intentionally omitted):

- `DATABASE_URL` — required PostgreSQL connection.
- `JWT_SECRET` — required session signing secret.
- `APP_ORIGIN` — server canonical origin for admin mutation origin checks.
- `MELIPAYAMAK_OTP_TOKEN` — OTP provider token.
- `SEP_TERMINAL_ID` — required SEP merchant terminal.
- `SEP_CALLBACK_URL` — server callback; production documentation requires the registered HTTPS receipt URL.
- `SPOTPLAYER_KEY` — SpotPlayer licence API.
- `NEXT_PUBLIC_LMS_ENABLED` — public build-time LMS navigation flag.
- `FARTAK_PRIVATE_STORAGE_DIR` — private persistent LMS storage root; production convention `/app/private-storage`.
- `FARTAK_PUBLIC_UPLOAD_DIR` — public persistent upload root; production convention `/app/public/uploads`.
- `NODE_ENV` — managed by Next.js.
- `ADMIN_INTEGRATION_TEST_CONFIRM` — integration-test guard.
- `CART_EXACT_DIAGNOSTICS` — cart diagnostic behavior; inspect before enabling.
- `GIT_COMMIT_SHA` — deployment/version metadata where used.

Use `.env.example` as the template and `.env.local` locally. Never commit secrets. A safe non-production PostgreSQL database is required for full build/runtime/integration verification.

## 14. Current Progress

### Completed

- Admin foundation, Course Workspace, mutation hardening/contracts, admin design-system polish, and security hardening (verified by commits).
- Tavana Server/Client serialization repair.
- Student LMS workspaces.
- Assignment lifecycle and revisions.
- Chapter teacher ownership and mentor communication.
- Access-policy consolidation/navigation cleanup.
- Admin/student LMS scheduling.
- Profile save/pending-state hardening.
- Innovation Fund persisted registration answer and server-authoritative 72% subsidy implementation.
- Dedicated Tavana checkout continuation/cart route.
- Tavana navigation placement and exact five anchors.
- Latest Tavana subsidy public copy and FAQ order/link behavior.
- Latest focused suite: 271/271.

### In Progress

- No product implementation is currently in progress.
- This `chat.md` handoff is the active task.

### Not Started

- No newly requested next feature exists in the current conversation.
- Future schema improvements listed in the access-policy document are proposals only.
- Malware scanning/file-signature hardening remains future work.

### Blocked

- Full local production build completion and runtime/browser verification require a configured safe non-production `DATABASE_URL`.

## 15. Exact Stopping Point

Immediately before this handoff, the user requested the latest Tavana public copy and FAQ ordering changes. Those changes were implemented, verified, and subsequently committed as `ed50ffa Update Tavana support copy and FAQ content`.

The last successful verification was:

- typecheck passed;
- lint passed with two known warnings;
- focused suite passed 271/271;
- Next production compilation and its lint/type phase passed.

The last failed action was the final `npm run build` page-data phase, which stopped because `DATABASE_URL` was missing. The reported route was `/api/lms/admin/assignments/course-teacher`, though the exact first failing route can vary by collection order. No production database was used.

Current HEAD includes the completed Tavana changes. Before `chat.md`, Git had no tracked modifications and one unrelated untracked `tsmain.txt`. There is no unresolved code edit from the Tavana task. The next expected action is to inspect the current Git state and wait for/execute the user’s next scoped request; if runtime verification is desired, configure an approved non-production database first.

## 16. Next Steps — Ordered

### Step 1 — Reconcile repository state after handoff

**Goal:** Ensure no work occurred after this document was generated.

**Files likely involved:** `chat.md`, `git status`, recent commits.

**Exact action:** Read this file fully; run `git status --short`, `git branch --show-current`, `git log -3 --oneline`, and inspect any new diff. Preserve `tsmain.txt` unless the user clarifies ownership.

**Verify:** Branch remains intended and repository evidence agrees with this handoff.

### Step 2 — Receive and scope the next user request

**Goal:** Avoid speculative changes after a completed phase.

**Exact action:** Identify frozen systems and inspect only relevant files before editing. Do not redo Tavana FAQ/navigation/subsidy work.

**Verify:** Planned changes map directly to explicit user authorization.

### Step 3 — Optional safe runtime verification

**Goal:** Complete the only known missing verification.

**Files/services:** environment configuration, safe non-production PostgreSQL, Next production server, `/toana` and relevant dashboard routes.

**Exact action:** Only if authorized and a non-production database is available, provide `DATABASE_URL`, run `npm run build`, `npm start`, and test the relevant routes. Never point this verification at production data.

**Verify:** Build completes; `/toana` returns 200; FAQ/link/navigation work; database-derived price remains authoritative; no Server/Client serialization digest appears.

### Step 4 — Run proportional regression checks after future changes

**Goal:** Preserve fragile commerce/auth/LMS invariants.

**Exact action:** At minimum run `git diff --check`, `npx tsc --noEmit`, lint, focused tests, and build. Add guarded integration tests when authorization/data access changes.

**Verify:** Report compilation separately from database/runtime verification and disclose skips/failures precisely.

## 17. Open Questions

1. **Is a safe non-production `DATABASE_URL` available?** Blocks full build page-data/runtime/integration verification; requires environment/user coordination.
2. **What is the intended disposition of `tsmain.txt`?** Does not block Fartak work; requires user input before deletion/addition because it appears unrelated and is untracked user data.
3. **Have migrations 023 and 024 been applied in any target environment?** Unknown. This conversation did not run them. Deployment readiness requires environment-specific confirmation; do not query production without authorization.
4. **Should the two lint warnings be cleaned up?** Non-blocking and can be decided later; they were outside recent frozen scopes.
5. **Which feature/phase follows the completed Tavana copy task?** Requires a new user request; do not infer one.

## 18. User Requirements and Preferences

- Work on the specified branch; do not switch to main or merge unless explicitly asked.
- Do not commit/push/deploy/run migrations/modify production data unless explicitly authorized for that task.
- Begin changes with inspection and evidence, not guesses.
- Keep solutions narrow; do not add unrelated features or broad rewrites.
- Preserve approved Persian copy exactly, including half-spaces and punctuation.
- Keep public Tavana navigation order and anchors exact.
- Server-side authorization and pricing are authoritative; client flags are untrusted.
- Maintain course/commerce schema separation.
- Preserve deep links and use safe legacy redirects rather than deleting working routes casually.
- Maintain RTL, responsive, keyboard, focus, ARIA, and touch behavior; do not claim WCAG compliance without a formal audit.
- Never log personal profile data, phone numbers, OTPs, tokens, cookies, passwords, connection strings, or full SQL errors.
- Report exact verification limitations, especially missing database environments.
- Do not modify frozen files merely to reformat or “clean up” them.

## 19. Critical Context for the Next AI

- The repository is mature and multi-domain. Do not treat it as a greenfield LMS.
- Commerce `enrollments` and educational `lms_enrollments` are deliberately different. Confusing them creates both product and authorization bugs.
- Teacher instructional assignment and communication-teacher assignment are deliberately different. Never grant instructional access from `lms_course_teacher_assignments`.
- Mentor authorization is exact and current by course. Avoid cross-course aggregation; historical student chat is read-only and intentionally preserved.
- Tavana’s 72% subsidy is a financial/security invariant derived from persisted authenticated profile state. Never accept client price/eligibility claims.
- Payment, receipt callback, OTP/auth/session, and storage paths are fragile production systems; inspect their contract tests and explicit task scope before touching them.
- Tavana is an async Server Component with small client islands. The prior component-function serialization failure was real; keep props plain.
- The exact public navigation and latest FAQ/copy are approved. Tests intentionally lock them down.
- A failed `next build` at page-data collection is currently expected without `DATABASE_URL`; it does not excuse skipping compilation/type/test checks, and it is not proof of runtime correctness.
- Old phase “frozen file” regression tests contain narrow later-feature exceptions. When a new authorized task changes a historically frozen file, update exceptions narrowly and explain why; never disable the guard broadly.
- `README.md` and `docs/lms-access-policy.md` contain important operational truth. Read them before database, storage, deployment, or authorization work.
- There are no secrets in this document. Never add values from local environment files.

## 20. Continuation Instructions for the Next Agent

You are continuing an existing project, not starting a new one.

Before modifying anything:

1. Read this entire `chat.md`.
2. Inspect the actual repository/workspace.
3. Verify that repository state still matches this document.
4. Check `git status`, the current branch, recent commits, and current changes.
5. Read every file relevant to the next task.
6. Do not redo completed work.
7. Do not reverse documented decisions without evidence and explicit scope.
8. Do not assume unverified work is functioning.
9. Continue from **Exact Stopping Point** and **Next Steps — Ordered**.
10. If repository/runtime reality conflicts with `chat.md`, trust repository/runtime evidence and explicitly record the discrepancy.

**Recommended first action:** run the read-only Git state commands from Step 1, confirm `ed50ffa` (or identify later commits), preserve the unrelated `tsmain.txt`, and then scope the user’s next request against the current repository rather than repeating the completed Tavana work.
