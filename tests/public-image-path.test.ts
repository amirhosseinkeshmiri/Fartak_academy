import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizePublicImageUrl,
  publicImageProxyUrl,
  uploadRelativePath,
} from "../lib/publicImagePath.ts";

test("normalizes legacy and new course image URLs", () => {
  assert.equal(
    normalizePublicImageUrl("/images/courses/course.jpg", "course"),
    "/images/courses/course.jpg",
  );
  assert.equal(
    normalizePublicImageUrl("/uploads/courses/course.webp", "course"),
    "/uploads/courses/course.webp",
  );
});

test("rejects traversal, external URLs, and category mismatches", () => {
  assert.equal(
    normalizePublicImageUrl("/images/courses/%2e%2e/secret.jpg", "course"),
    null,
  );
  assert.equal(
    normalizePublicImageUrl("https://example.com/course.jpg", "course"),
    null,
  );
  assert.equal(
    normalizePublicImageUrl("/images/blog/post.jpg", "course"),
    null,
  );
});

test("preserves unicode filenames through URL encoding", () => {
  assert.equal(
    normalizePublicImageUrl("/images/courses/دوره.jpg", "course"),
    "/images/courses/%D8%AF%D9%88%D8%B1%D9%87.jpg",
  );
});

test("creates one centralized proxy URL", () => {
  const proxied = publicImageProxyUrl(
    "/images/courses/negotiation-1d495122.jpg",
    "course",
  );
  assert.match(proxied, /^\/api\/public-image\?/);
  assert.equal(
    uploadRelativePath("/images/lms/courses/tavana.jpg"),
    "lms/courses/tavana.jpg",
  );
});
