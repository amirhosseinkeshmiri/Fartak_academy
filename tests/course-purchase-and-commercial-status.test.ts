import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  COURSE_COMMERCIAL_STATUS_LABELS,
  DEFAULT_COURSE_COMMERCIAL_STATUS,
  isCourseCommercialStatus,
} from "../lib/courseCommercialStatus.ts";

const read = (path: string) => readFileSync(path, "utf8");

test("course commercial statuses have stable stored values and Persian labels", () => {
  assert.equal(DEFAULT_COURSE_COMMERCIAL_STATUS, "in_progress");
  assert.equal(
    COURSE_COMMERCIAL_STATUS_LABELS.in_progress,
    "در حال برگزاری",
  );
  assert.equal(
    COURSE_COMMERCIAL_STATUS_LABELS.offline_purchase,
    "خرید دوره آفلاین",
  );
  assert.equal(isCourseCommercialStatus("in_progress"), true);
  assert.equal(isCourseCommercialStatus("offline_purchase"), true);
  assert.equal(isCourseCommercialStatus("active"), false);
});

test("commercial status migration safely defaults existing courses", () => {
  const migration = read("migrations/025_course_commercial_status.sql");
  assert.match(migration, /ADD COLUMN IF NOT EXISTS commercial_status TEXT/);
  assert.match(migration, /SET commercial_status = 'in_progress'/);
  assert.match(migration, /ALTER COLUMN commercial_status SET NOT NULL/);
  assert.match(
    migration,
    /CHECK \(commercial_status IN \('in_progress', 'offline_purchase'\)\)/,
  );
  assert.doesNotMatch(migration, /DELETE FROM|DROP TABLE|DROP COLUMN/);
});

test("admin create and edit persist the commercial status", () => {
  const adminCourses = read("data-layer/admin/adminCourses.ts");
  const newPage = read("app/(admin)/admin/courses/new/page.tsx");
  const editPage = read("app/(admin)/admin/courses/[id]/edit/page.tsx");
  const newForm = read("features/admin/courses/CourseNewForm.tsx");
  const editForm = read("features/admin/courses/CourseEditForm.tsx");

  assert.match(adminCourses, /INSERT INTO courses[\s\S]+commercial_status/);
  assert.match(adminCourses, /isCourseCommercialStatus/);
  for (const source of [newPage, editPage, newForm, editForm]) {
    assert.match(source, /commercial_status/);
  }
});

test("course cards render the commercial badge above the course image", () => {
  const card = read("features/courses/components/CourseCard.tsx");
  const badgeIndex = card.indexOf("COURSE_COMMERCIAL_STATUS_LABELS");
  const imageIndex = card.indexOf("<CourseImage");
  assert.ok(badgeIndex >= 0 && badgeIndex < imageIndex);
});

test("owned-course CTAs take priority over purchase actions", () => {
  const card = read("features/courses/components/CourseCard.tsx");
  const detailButton = read("features/dashboard/profile/AddToCartButton.tsx");
  assert.match(card, /owned \? "مشاهده دوره" : "ثبت نام"/);
  assert.match(detailButton, /if \(alreadyOwned\)/);
  assert.match(detailButton, /شما این دوره را خریداری کرده‌اید/);
  assert.match(detailButton, /مشاهده دوره‌های من/);
});

test("cart creation and payment token issuance reject existing ownership", () => {
  const cartRoute = read("app/api/cart/route.ts");
  const tavanaCartRoute = read("app/api/cart/tavana/route.ts");
  const paymentRoute = read("app/api/payment/route.ts");

  assert.match(cartRoute, /userHasCourse/);
  assert.match(tavanaCartRoute, /userHasCourse/);
  assert.match(paymentRoute, /getOwnedCourseIds/);
  for (const source of [cartRoute, tavanaCartRoute, paymentRoute]) {
    assert.match(source, /COURSE_ALREADY_OWNED/);
    assert.match(source, /(?:status:\s*409|\n\s*409,)/);
  }
  assert.ok(
    paymentRoute.indexOf("COURSE_ALREADY_OWNED") <
      paymentRoute.indexOf("fetch(SEP_TOKEN_URL"),
  );
});

test("callback preserves replay and enrollment uniqueness behavior", () => {
  const receipt = read("app/api/receipt/route.ts");
  assert.match(receipt, /processed_refnums/);
  assert.match(receipt, /ON CONFLICT \(ref_num\) DO NOTHING/);
  assert.match(receipt, /ON CONFLICT \(user_id, course_id\) DO NOTHING/g);
});
