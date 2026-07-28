import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { deriveLmsCourseDeliveryStatus } from "../lib/lmsCourseDeliveryStatus.ts";
import {
  scheduleTimestampToIso,
  tehranLocalDateTimeToIso,
} from "../lib/lmsScheduleTime.ts";
import { isSafeLmsMeetingUrl } from "../lib/lmsScheduleMeetingUrl.ts";

const migration = readFileSync(
  "migrations/022_lms_course_schedule.sql",
  "utf8",
);
const types = readFileSync("features/lms/schedule/types.ts", "utf8");
const validation = readFileSync(
  "data-layer/lms/schedule/validation.ts",
  "utf8",
);
const dataLayer = readFileSync(
  "data-layer/lms/schedule/lmsCourseSchedule.ts",
  "utf8",
);
const timeSource = readFileSync("lib/lmsScheduleTime.ts", "utf8");
const workspaceConfig = readFileSync(
  "features/admin/courses/workspace/courseWorkspaceConfig.ts",
  "utf8",
);
const adminPage = readFileSync(
  "app/(admin)/admin/courses/[id]/schedule/page.tsx",
  "utf8",
);
const adminManager = readFileSync(
  "features/lms/admin/schedule/ScheduleManager.tsx",
  "utf8",
);
const collectionRoute = readFileSync(
  "app/api/lms/admin/course-workspaces/[commerceCourseId]/schedule/route.ts",
  "utf8",
);
const itemRoute = readFileSync(
  "app/api/lms/admin/course-workspaces/[commerceCourseId]/schedule/[scheduleItemId]/route.ts",
  "utf8",
);

test("schedule migration is additive and creates the intended relationships", () => {
  assert.match(
    migration,
    /CREATE TABLE IF NOT EXISTS lms_course_schedule_items/,
  );
  assert.match(
    migration,
    /course_id[\s\S]+REFERENCES lms_courses \(id\) ON DELETE CASCADE/,
  );
  assert.match(
    migration,
    /chapter_id[\s\S]+REFERENCES lms_chapters \(id\) ON DELETE SET NULL/,
  );
  assert.match(
    migration,
    /teacher_id\s+UUID[\s\S]+REFERENCES users \(id\) ON DELETE SET NULL/,
  );
  assert.doesNotMatch(
    migration,
    /REFERENCES courses|DROP TABLE|TRUNCATE|DELETE FROM|UPDATE /,
  );
});

test("schedule migration constrains time, ordering, delivery, and status", () => {
  assert.match(migration, /CHECK \(BTRIM\(title\) <> ''\)/);
  assert.match(migration, /CHECK \(ends_at > starts_at\)/);
  assert.match(migration, /CHECK \(sort_order >= 0\)/);
  for (const value of ["in_person", "online", "hybrid"]) {
    assert.match(migration, new RegExp(`'${value}'`));
  }
  for (const value of [
    "draft",
    "scheduled",
    "completed",
    "cancelled",
    "rescheduled",
  ]) {
    assert.match(migration, new RegExp(`'${value}'`));
  }
  assert.match(migration, /course_id, starts_at, sort_order/);
  assert.match(migration, /course_id, status, starts_at/);
  assert.match(migration, /WHERE chapter_id IS NOT NULL/);
  assert.match(migration, /WHERE teacher_id IS NOT NULL/);
});

test("schedule domain models are serializable and keep meeting links admin-only", () => {
  assert.match(types, /export type LmsScheduleDeliveryType/);
  assert.match(types, /export type LmsScheduleStatus/);
  assert.match(types, /export type LmsScheduleDbRow/);
  assert.match(types, /export type AdminLmsScheduleItem/);
  assert.match(types, /export type StudentLmsScheduleItem/);
  assert.match(types, /export type CreateLmsScheduleItemInput/);
  assert.match(types, /export type UpdateLmsScheduleItemInput/);
  const studentModel = types.match(
    /export type StudentLmsScheduleItem = \{([\s\S]*?)\n\};/,
  )?.[1];
  assert.ok(studentModel);
  assert.doesNotMatch(studentModel, /meetingUrl|createdAt|updatedAt|courseId/);
  assert.match(studentModel, /startsAt: string/);
  assert.match(studentModel, /endsAt: string/);
});

test("Tehran local input converts without relying on server timezone", () => {
  assert.equal(
    tehranLocalDateTimeToIso("2026-01-15T10:00"),
    "2026-01-15T06:30:00.000Z",
  );
  assert.equal(
    tehranLocalDateTimeToIso("2026-07-15T10:00:30"),
    "2026-07-15T06:30:30.000Z",
  );
  assert.equal(tehranLocalDateTimeToIso("2026-02-30T10:00"), null);
  assert.equal(tehranLocalDateTimeToIso("2026-01-15 10:00"), null);
  assert.equal(
    scheduleTimestampToIso("2026-01-15T06:30:00.000Z"),
    "2026-01-15T06:30:00.000Z",
  );
  assert.match(timeSource, /Asia\/Tehran/);
  assert.doesNotMatch(timeSource, /\+03:30|\+0330|12600000/);
});

test("central validation applies delivery-specific and URL safety rules", () => {
  assert.match(validation, /import "server-only"/);
  assert.match(validation, /title\.length > 255/);
  assert.match(validation, /Number\.isSafeInteger\(input\.sortOrder\)/);
  assert.match(validation, /Date\.parse\(endsAt\) <= Date\.parse\(startsAt\)/);
  assert.match(validation, /input\.deliveryType === "in_person"/);
  assert.match(validation, /input\.deliveryType === "online"/);
  assert.match(validation, /input\.deliveryType === "hybrid"/);
  assert.match(validation, /isSafeLmsMeetingUrl/);
  assert.equal(isSafeLmsMeetingUrl("https://meet.example.com/room"), true);
  assert.equal(isSafeLmsMeetingUrl("http://meet.example.com/room"), false);
  assert.equal(isSafeLmsMeetingUrl("javascript:alert(1)"), false);
  assert.equal(isSafeLmsMeetingUrl("data:text/html,test"), false);
  assert.equal(
    isSafeLmsMeetingUrl("https://user:secret@meet.example.com/room"),
    false,
  );
  assert.equal(isSafeLmsMeetingUrl("not a url"), false);
});

test("student reads are enrollment-scoped, hide drafts, and omit meeting URLs", () => {
  assert.match(dataLayer, /assertStudentCourseAccess\(courseId\)/);
  assert.match(dataLayer, /access\.session\.user_id !== userId/);
  assert.match(
    dataLayer,
    /item\.status IN \('scheduled', 'completed', 'cancelled', 'rescheduled'\)/,
  );
  const studentRead = dataLayer.match(
    /export async function getStudentCourseSchedule([\s\S]*?)export async function getNextStudentCourseSession/,
  )?.[1];
  assert.ok(studentRead);
  assert.doesNotMatch(studentRead, /meeting_url/);
  assert.match(studentRead, /ORDER BY item\.starts_at, item\.sort_order/);
});

test("next session uses database time and only active future statuses", () => {
  const nextRead = dataLayer.match(
    /export async function getNextStudentCourseSession([\s\S]*?)export async function createCourseScheduleItem/,
  )?.[1];
  assert.ok(nextRead);
  assert.match(nextRead, /item\.status IN \('scheduled', 'rescheduled'\)/);
  assert.match(nextRead, /item\.starts_at > NOW\(\)/);
  assert.match(nextRead, /ORDER BY item\.starts_at/);
  assert.match(nextRead, /LIMIT 1/);
  assert.doesNotMatch(nextRead, /lms_tasks|lms_lessons|lms_mentor_sessions/);
});

test("admin mutations validate ancestry and preserve schedule history", () => {
  assert.match(dataLayer, /import "server-only"/);
  assert.match(dataLayer, /await requireAdmin\(\)/);
  assert.match(dataLayer, /WHERE id = \$1 AND course_id = \$2/);
  assert.match(dataLayer, /assignment\.chapter_id = \$2/);
  assert.match(dataLayer, /chapter\.course_id = \$2/);
  assert.match(dataLayer, /teacher\.role = 'teacher'/);
  assert.match(dataLayer, /status = 'cancelled'/);
  assert.match(dataLayer, /rescheduled_from = starts_at/);
  assert.match(dataLayer, /status = 'rescheduled'/);
  assert.match(dataLayer, /AND status = 'draft'/);
  assert.match(dataLayer, /updated_at = NOW\(\)/);
  assert.doesNotMatch(dataLayer, /SET\s+course_id\s*=/);
});

test("reorder rejects duplicate or mixed-course items and is transactional", () => {
  const reorder = dataLayer.match(
    /export async function reorderCourseScheduleItems([\s\S]*)/,
  )?.[1];
  assert.ok(reorder);
  assert.match(reorder, /new Set\(orderedScheduleItemIds\)\.size/);
  assert.match(reorder, /await client\.query\("BEGIN"\)/);
  assert.match(reorder, /WHERE course_id = \$1/);
  assert.match(
    reorder,
    /ownedItems\.rowCount !== orderedScheduleItemIds\.length/,
  );
  assert.match(reorder, /UNNEST\(\$1::uuid\[\], \$2::int\[\]\)/);
  assert.match(reorder, /await client\.query\("COMMIT"\)/);
  assert.match(reorder, /await client\.query\("ROLLBACK"\)/);
});

test("course delivery status derives all stable states", () => {
  const now = "2026-07-28T08:00:00.000Z";
  assert.equal(deriveLmsCourseDeliveryStatus([], now), "not_scheduled");
  assert.equal(
    deriveLmsCourseDeliveryStatus(
      [{ startsAt: "2026-07-29T08:00:00.000Z", status: "scheduled" }],
      now,
    ),
    "upcoming",
  );
  assert.equal(
    deriveLmsCourseDeliveryStatus(
      [
        { startsAt: "2026-07-27T08:00:00.000Z", status: "completed" },
        { startsAt: "2026-07-29T08:00:00.000Z", status: "rescheduled" },
      ],
      now,
    ),
    "in_progress",
  );
  assert.equal(
    deriveLmsCourseDeliveryStatus(
      [{ startsAt: "2026-07-27T08:00:00.000Z", status: "completed" }],
      now,
    ),
    "completed",
  );
  assert.equal(
    deriveLmsCourseDeliveryStatus(
      [{ startsAt: "2026-07-29T08:00:00.000Z", status: "cancelled" }],
      now,
    ),
    "not_scheduled",
  );
});

test("admin Course Workspace exposes a linked-course schedule section", () => {
  assert.match(
    workspaceConfig,
    /key:\s*"schedule"[\s\S]*label:\s*"برنامه برگزاری"[\s\S]*segment:\s*"schedule"/,
  );
  assert.match(adminPage, /getAdminCourseWorkspace\(id\)/);
  assert.match(adminPage, /identity\.educationalCourseId/);
  assert.match(adminPage, /EducationNotLinked/);
  assert.match(adminPage, /getAdminCourseSchedule/);
  assert.match(adminPage, /adminGetChapterTeacherRows/);
});

test("admin schedule mutations enforce admin, origin, and workspace ancestry", () => {
  for (const source of [collectionRoute, itemRoute]) {
    assert.match(source, /await requireAdmin\(\)/);
    assert.match(source, /isTrustedSameOriginMutation\(request\)/);
    assert.match(source, /getAdminCourseWorkspace\(commerceCourseId\)/);
    assert.match(source, /INTERNAL_ERROR/);
    assert.doesNotMatch(source, /error\.message|String\(error\)/);
  }
  assert.match(collectionRoute, /createCourseScheduleItem/);
  assert.match(collectionRoute, /reorderCourseScheduleItems/);
  assert.match(itemRoute, /updateCourseScheduleItem/);
  assert.match(itemRoute, /cancelCourseScheduleItem/);
  assert.match(itemRoute, /markCourseScheduleItemCompleted/);
  assert.match(itemRoute, /rescheduleCourseScheduleItem/);
  assert.match(itemRoute, /deleteDraftScheduleItem/);
});

test("admin schedule UI is responsive, explicit, and keeps URLs controlled", () => {
  assert.match(adminManager, /hidden md:block/);
  assert.match(adminManager, /md:hidden/);
  assert.match(adminManager, /aria-label="بستن فرم"/);
  assert.match(adminManager, /window\.confirm/);
  assert.match(adminManager, /aria-live="polite"/);
  assert.match(adminManager, /isSafeLmsMeetingUrl/);
  assert.match(adminManager, /rel="noopener noreferrer"/);
  assert.match(adminManager, /زمان قبلی:/);
  assert.match(adminManager, /onMove=\{move\}/);
  assert.doesNotMatch(adminManager, /dangerouslySetInnerHTML/);
});

test("schedule creation exposes only draft and scheduled initial states", () => {
  const statusSelect = adminManager.match(
    /id="schedule-status"([\s\S]*?)<\/select>/,
  )?.[0];
  assert.ok(statusSelect);
  assert.match(statusSelect, /value="draft"/);
  assert.match(statusSelect, /value="scheduled"/);
  assert.doesNotMatch(statusSelect, /value="completed"/);
  assert.doesNotMatch(statusSelect, /value="cancelled"/);
  assert.doesNotMatch(statusSelect, /value="rescheduled"/);
  assert.match(
    dataLayer,
    /markCourseScheduleItemCompleted[\s\S]*status IN \('scheduled', 'rescheduled'\)/,
  );
});

test("schedule foundation does not modify frozen systems or add UI", () => {
  const changed = new Set(
    execFileSync("git", ["diff", "--name-only", "HEAD"], {
      encoding: "utf8",
    })
      .trim()
      .split("\n")
      .filter(Boolean),
  );
  for (const frozen of [
    "app/api/payment/route.ts",
    "app/api/receipt/route.ts",
    "app/api/cart/route.ts",
    "data-layer/payment/SendPayment.ts",
    "utils/authGuard.ts",
    "data-layer/user/getSession.ts",
    "utils/lmsPrivateStorage.ts",
    "features/toana/TavanaLandingPage.tsx",
  ]) {
    assert.equal(changed.has(frozen), false, `${frozen} must remain unchanged`);
  }
  assert.equal(
    [...changed].some((path) => path.includes("/schedule/page.tsx")),
    false,
  );
});
