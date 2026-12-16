import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  ADMIN_PAGE_SIZE,
  parseAdminPagination,
  toAdminPaginatedResult,
} from "../lib/adminPagination.ts";

const boundedDataSources = [
  "data-layer/admin/getAllOrders.ts",
  "data-layer/admin/getEnrollmentReport.ts",
  "data-layer/admin/adminBlog.ts",
  "data-layer/lms/admin/adminLmsEnrollments.ts",
];

test("administrator pagination validates pages and caps page sizes", () => {
  assert.deepEqual(parseAdminPagination(undefined), {
    page: 1,
    pageSize: ADMIN_PAGE_SIZE,
    offset: 0,
  });
  assert.equal(parseAdminPagination("invalid").page, 1);
  assert.equal(parseAdminPagination("-2").page, 1);
  assert.equal(parseAdminPagination("2").offset, ADMIN_PAGE_SIZE);
  assert.equal(parseAdminPagination(1, 1_000).pageSize, 100);

  assert.deepEqual(
    toAdminPaginatedResult(["row"], 51, parseAdminPagination("3")),
    {
      items: ["row"],
      total: 51,
      page: 3,
      pageSize: ADMIN_PAGE_SIZE,
      totalPages: 3,
    },
  );
});

test("growing administrator browser lists are bounded and stably ordered", () => {
  for (const file of boundedDataSources) {
    const source = readFileSync(file, "utf8");
    assert.match(source, /\bLIMIT\b/i, `${file} must bound browser rows`);
    assert.match(source, /\bOFFSET\b/i, `${file} must use server pagination`);
    assert.match(source, /\bORDER BY\b/i, `${file} must order pages`);
    assert.doesNotMatch(source, /SELECT\s+\*/i);
  }
});

test("chapter task summary uses one grouped submission count", () => {
  const dataSource = readFileSync(
    "data-layer/lms/tasks/getTasksForChapter.ts",
    "utf8",
  );
  const page = readFileSync(
    "app/(admin)/admin/lms/courses/[id]/chapters/[chapterId]/tasks/page.tsx",
    "utf8",
  );

  assert.match(dataSource, /COUNT\(s\.id\)::int AS submission_count/);
  assert.match(dataSource, /GROUP BY t\.id/);
  assert.doesNotMatch(page, /getSubmissionsForTask|tasks\.map\(\s*async/);
  assert.match(page, /Promise\.all/);
});

test("administrator performance patch adds no persistent caching", () => {
  for (const file of [...boundedDataSources, "lib/adminPagination.ts"]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /unstable_cache|revalidate\s*:/);
  }
});

test("performance patch does not modify frozen-system paths", () => {
  const changed = execFileSync("git", ["diff", "--name-only", "HEAD"], {
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .filter(Boolean);
  const frozenPrefixes = [
    "app/(auth)/",
    "app/api/auth/",
    "app/api/payment/",
    "app/api/sep/",
    "app/(main)/",
    "app/(lms)/",
    "app/(teacher)/",
    "app/(mentor)/",
    "migrations/",
  ];
  const namingOnlyExceptions = new Set([
    "app/(main)/courses/page.tsx",
    "app/(main)/layout.tsx",
    "app/(main)/toana/page.tsx",
    "app/api/payment/route.ts",
    "migrations/023_users_info_innovation_fund_answer.sql",
    "migrations/024_cart_price_quote_snapshot.sql",
  ]);

  for (const file of changed) {
    if (namingOnlyExceptions.has(file)) continue;
    assert.equal(
      frozenPrefixes.some((prefix) => file.startsWith(prefix)),
      false,
      `${file} is in a frozen system`,
    );
  }
});
