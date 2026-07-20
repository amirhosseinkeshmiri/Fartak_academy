import assert from "node:assert/strict";
import test from "node:test";
import {
  isValidCourseId,
  shouldArchiveCourse,
  type CourseDependencies,
} from "../lib/courseDeletion.ts";

const noDependencies: CourseDependencies = {
  has_enrollment: false,
  has_certificate: false,
  has_cart_history: false,
  has_lms_course: false,
};

test("an unused course is eligible for hard deletion", () => {
  assert.equal(shouldArchiveCourse(noDependencies), false);
});

for (const dependency of [
  "has_enrollment",
  "has_certificate",
  "has_cart_history",
  "has_lms_course",
] as const) {
  test(`a course with ${dependency} is archived`, () => {
    assert.equal(
      shouldArchiveCourse({ ...noDependencies, [dependency]: true }),
      true,
    );
  });
}

test("course IDs must be canonical UUIDs", () => {
  assert.equal(isValidCourseId("92be8a6d-80d5-4f8b-a199-0a19f5a69f9d"), true);
  assert.equal(isValidCourseId("not-a-uuid"), false);
  assert.equal(isValidCourseId("92be8a6d80d54f8ba1990a19f5a69f9d"), false);
});
