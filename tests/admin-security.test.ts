import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  hasOnlyObjectKeys,
  isTrustedSameOriginMutation,
  resolveTrustedRequestOrigin,
} from "../lib/adminRequestSecurity.ts";
import { neutralizeSpreadsheetCell } from "../lib/spreadsheetSecurity.ts";

test("administrator mutation origin checks reject cross-site browser requests", () => {
  assert.equal(
    isTrustedSameOriginMutation(
      new Request("https://academy.example/api/lms/admin/example", {
        method: "POST",
        headers: {
          origin: "https://attacker.example",
          "sec-fetch-site": "cross-site",
        },
      }),
      "",
    ),
    false,
  );
  assert.equal(
    isTrustedSameOriginMutation(
      new Request("https://academy.example/api/lms/admin/example", {
        method: "POST",
        headers: { origin: "https://academy.example" },
      }),
      "",
    ),
    true,
  );
  assert.equal(
    isTrustedSameOriginMutation(
      new Request("https://academy.example/api/lms/admin/example", {
        method: "POST",
        headers: { origin: "not a URL" },
      }),
      "",
    ),
    false,
  );
});

test("administrator origins resolve through validated reverse-proxy headers", () => {
  const request = new Request(
    "http://internal-container:3000/api/lms/admin/example",
    {
      method: "POST",
      headers: {
        origin: "https://academy.example",
        "x-forwarded-host": "Academy.Example, internal-container:3000",
        "x-forwarded-proto": "https, http",
      },
    },
  );
  assert.equal(
    resolveTrustedRequestOrigin(request, ""),
    "https://academy.example",
  );
  assert.equal(isTrustedSameOriginMutation(request, ""), true);
});

test("configured origin has priority and malicious proxy values fail closed", () => {
  const configured = new Request("http://internal:3000/api", {
    method: "POST",
    headers: {
      origin: "https://academy.example",
      "x-forwarded-host": "attacker.example",
      "x-forwarded-proto": "https",
    },
  });
  assert.equal(
    isTrustedSameOriginMutation(configured, "https://academy.example"),
    true,
  );
  for (const headers of [
    {
      origin: "https://academy.example",
      "x-forwarded-host": "academy.example/path",
      "x-forwarded-proto": "https",
    },
    {
      origin: "https://academy.example",
      "x-forwarded-host": "academy.example@attacker.example",
      "x-forwarded-proto": "https",
    },
    {
      origin: "not a URL",
      "x-forwarded-host": "academy.example",
      "x-forwarded-proto": "https",
    },
  ]) {
    assert.equal(
      isTrustedSameOriginMutation(
        new Request("http://internal:3000/api", { method: "POST", headers }),
        "",
      ),
      false,
    );
  }
});

test("missing Origin preserves the existing non-browser policy", () => {
  assert.equal(
    isTrustedSameOriginMutation(
      new Request("https://academy.example/api", { method: "POST" }),
      "",
    ),
    true,
  );
  assert.equal(
    isTrustedSameOriginMutation(
      new Request("https://academy.example/api", {
        method: "POST",
        headers: { "sec-fetch-site": "cross-site" },
      }),
      "",
    ),
    false,
  );
});

test("administrator JSON bodies reject unexpected fields", () => {
  assert.equal(hasOnlyObjectKeys({ courseId: "x" }, ["courseId"]), true);
  assert.equal(
    hasOnlyObjectKeys({ courseId: "x", role: "admin" }, ["courseId"]),
    false,
  );
  assert.equal(hasOnlyObjectKeys([], ["courseId"]), false);
});

test("spreadsheet cells neutralize every formula prefix without changing numbers", () => {
  for (const value of [
    '=HYPERLINK("https://example.invalid")',
    "+1+1",
    "-1+1",
    "@SUM(A1:A2)",
    "\tformula",
    "\rformula",
  ]) {
    assert.equal(neutralizeSpreadsheetCell(value), `'${value}`);
  }
  assert.equal(neutralizeSpreadsheetCell("ordinary text"), "ordinary text");
  assert.equal(neutralizeSpreadsheetCell(42), 42);
});

test("admin APIs authorize before data access and protect mutation origins", () => {
  for (const file of [
    "app/api/lms/admin/assignments/course-teacher/route.ts",
    "app/api/lms/admin/assignments/mentor/route.ts",
    "app/api/lms/admin/assignments/mentor/[id]/route.ts",
    "app/api/lms/admin/assignments/teacher/route.ts",
    "app/api/lms/admin/assignments/teacher/[id]/route.ts",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.match(source, /requireAdmin|authorizeAdmin/);
    assert.match(source, /isTrustedSameOriginMutation/);
    assert.doesNotMatch(source, /export async function GET[^]*DELETE FROM/i);
  }
});

test("task administrator routes verify both chapter and course ancestry", () => {
  for (const file of [
    "app/(admin)/admin/lms/courses/[id]/chapters/[chapterId]/tasks/[taskId]/edit/page.tsx",
    "app/(admin)/admin/lms/courses/[id]/chapters/[chapterId]/tasks/[taskId]/submissions/page.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.match(source, /task\.chapter_id !== chapterId/);
    assert.match(source, /task\.course_id !== courseId/);
  }
});

test("private exports are non-cacheable and apply spreadsheet neutralization", () => {
  for (const file of [
    "app/api/admin/export/enrollments/route.ts",
    "app/api/admin/export/user/[userId]/route.ts",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.match(source, /requireAdmin/);
    assert.match(source, /neutralizeSpreadsheetCell/);
    assert.match(source, /Cache-Control": "private, no-store"/);
    assert.doesNotMatch(source, /password|otp|token/i);
  }
});

test("health and readiness responses expose no environment or database details", () => {
  const health = readFileSync("app/api/health/route.ts", "utf8");
  const readiness = readFileSync("app/api/readiness/route.ts", "utf8");
  assert.match(health, /status: "ok"/);
  assert.doesNotMatch(health, /process\.env|DATABASE_URL|hostname|service:/);
  assert.match(readiness, /SELECT 1/);
  assert.match(readiness, /query_timeout: 3_000/);
  assert.match(readiness, /status: "unavailable"/);
  assert.doesNotMatch(readiness, /error\.message|process\.env|DATABASE_URL/);
});

test("security phase does not modify frozen-system files", () => {
  const changed = execFileSync("git", ["diff", "--name-only", "HEAD"], {
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .filter(Boolean);
  const frozenPrefixes = [
    "app/(auth)/",
    "app/(main)/",
    "app/(lms)/",
    "app/(teacher)/",
    "app/(mentor)/",
    "app/api/otp/",
    "app/api/verify-otp/",
    "app/api/payment/",
    "app/api/receipt/",
    "app/api/cart/",
    "app/api/upload/",
    "data-layer/user/",
    "migrations/",
  ];
  const frozenFiles = ["middleware.ts", "utils/env.ts", "utils/rateLimiter.ts"];
  const authorizedExceptions = new Set([
    "app/(main)/courses/page.tsx",
    "app/(main)/layout.tsx",
    "data-layer/user/addUser.ts",
    "data-layer/user/getUser.ts",
    "migrations/023_users_info_innovation_fund_answer.sql",
    "migrations/024_cart_price_quote_snapshot.sql",
    "app/api/cart/route.ts",
    "app/api/payment/route.ts",
    "app/api/receipt/route.ts",
    "app/(main)/toana/page.tsx",
  ]);

  for (const file of changed) {
    if (authorizedExceptions.has(file)) continue;
    assert.equal(
      frozenFiles.includes(file) ||
        frozenPrefixes.some((prefix) => file.startsWith(prefix)),
      false,
      `${file} is in a frozen system`,
    );
  }
});
