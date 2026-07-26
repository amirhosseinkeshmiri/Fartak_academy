import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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

test("homepage hero renders only the active and temporary previous slide", () => {
  const source = readFileSync(
    "features/home/components/hero/HeroImage.tsx",
    "utf8",
  );

  assert.doesNotMatch(source, /heroSlides\.map/);
  assert.match(source, /previousIndex: number \| null/);
  assert.match(source, /renderedSlides\.map/);
  assert.match(
    source,
    /priority=\{active && !carousel\.hasAdvanced && index === 0\}/,
  );
  assert.match(source, /return \(\) => clearInterval\(interval\)/);
  assert.match(source, /window\.clearTimeout\(timeout\)/);
});

test("shared image wrappers support caller-specific sizes safely", () => {
  for (const file of [
    "components/CourseImage.tsx",
    "components/BlogImage.tsx",
    "components/LmsCourseImage.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.match(source, /sizes\?: string/);
    assert.match(source, /sizes=\{sizes \?\? "100vw"\}/);
  }

  assert.match(
    readFileSync("features/dashboard/cart/components/CartItem.tsx", "utf8"),
    /120px/,
  );
  assert.match(
    readFileSync("features/dashboard/components/MyCourse.tsx", "utf8"),
    /sizes="200px"/,
  );
  assert.match(
    readFileSync("features/courses/components/CourseCard.tsx", "utf8"),
    /sizes=\{imageSizes\}/,
  );
});
