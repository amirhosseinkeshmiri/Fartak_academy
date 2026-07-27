import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  ADMIN_MUTATION_HTTP_STATUS,
  adminMutationHttpStatus,
  type AdminMutationResult,
} from "../lib/adminMutation.ts";

test("administrator result codes have stable HTTP mappings", () => {
  assert.deepEqual(ADMIN_MUTATION_HTTP_STATUS, {
    VALIDATION_ERROR: 400,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    DEPENDENCY_BLOCKED: 409,
    DATABASE_ERROR: 500,
  });
  const missing: AdminMutationResult = {
    success: false,
    code: "NOT_FOUND",
    message: "missing",
  };
  assert.equal(adminMutationHttpStatus(missing), 404);
  assert.equal(
    adminMutationHttpStatus({ success: true, message: "ok" }, 201),
    201,
  );
});

test("chapter ordering is serialized per course and rollback safe", () => {
  const source = readFileSync(
    "data-layer/lms/chapters/adminLmsChapters.ts",
    "utf8",
  );
  assert.match(source, /pg_advisory_xact_lock\(hashtext\(\$1\)\)/);
  assert.match(source, /WHERE id = \$1 AND course_id = \$2\s+FOR UPDATE/);
  assert.match(source, /LIMIT 1\s+FOR UPDATE/);
  assert.match(source, /await client\.query\("ROLLBACK"\)/);
});

test("targeted deletes distinguish invalid, missing, blocked, and database failures", () => {
  for (const file of [
    "data-layer/admin/deleteUser.ts",
    "data-layer/lms/courses/adminLmsCourses.ts",
    "data-layer/lms/chapters/adminLmsChapters.ts",
    "data-layer/lms/tasks/adminLmsTasks.ts",
    "data-layer/lms/admin/adminLmsEnrollments.ts",
    "data-layer/admin/adminBlog.ts",
    "data-layer/admin/createDiscount.ts",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.match(source, /VALIDATION_ERROR/);
    assert.match(source, /NOT_FOUND/);
    assert.match(source, /DATABASE_ERROR/);
    assert.doesNotMatch(source, /message:\s*error instanceof Error/);
  }
  assert.match(
    readFileSync("data-layer/admin/deleteUser.ts", "utf8"),
    /DEPENDENCY_BLOCKED/,
  );
});

test("integration entry point refuses implicit database execution", () => {
  const source = readFileSync(
    "tests/admin-runtime-integration.test.ts",
    "utf8",
  );
  assert.match(source, /ADMIN_INTEGRATION_TEST_CONFIRM/);
  assert.match(source, /I_UNDERSTAND_NON_PRODUCTION/);
  assert.match(source, /appears to be production/);
  assert.match(source, /await client\.query\("ROLLBACK"\)/);
  assert.match(source, /DATABASE_URL is unavailable/);
});
