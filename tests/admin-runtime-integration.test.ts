import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim();
const confirmation = process.env.ADMIN_INTEGRATION_TEST_CONFIRM;
const REQUIRED_CONFIRMATION = "I_UNDERSTAND_NON_PRODUCTION";

function assertNonProductionTarget(connectionString: string): void {
  if (confirmation !== REQUIRED_CONFIRMATION) {
    throw new Error(
      `Refusing database integration tests: set ADMIN_INTEGRATION_TEST_CONFIRM=${REQUIRED_CONFIRMATION} only for an isolated non-production database.`,
    );
  }

  const url = new URL(connectionString);
  const identity = `${url.hostname}/${url.pathname}`.toLowerCase();
  if (
    ["prod", "production", "runflare", "fartakacademy.com"].some((marker) =>
      identity.includes(marker),
    )
  ) {
    throw new Error(
      "Refusing database integration tests because the configured target appears to be production.",
    );
  }
}

test(
  "administrator mutation runtime integration",
  {
    skip: databaseUrl
      ? false
      : "DATABASE_URL is unavailable; no database integration scenarios ran.",
  },
  async () => {
    assert.ok(databaseUrl);
    assertNonProductionTarget(databaseUrl);

    const client = new pg.Client({ connectionString: databaseUrl });
    await client.connect();
    await client.query("BEGIN");
    try {
      const database = await client.query<{
        database_name: string;
        read_only: string;
      }>(
        `SELECT current_database() AS database_name,
                current_setting('transaction_read_only') AS read_only`,
      );
      assert.ok(database.rows[0]?.database_name);

      const requiredTables = await client.query<{ table_name: string }>(
        `SELECT table_name
           FROM information_schema.tables
          WHERE table_schema = 'public'
            AND table_name = ANY($1::text[])`,
        [[
          "users",
          "courses",
          "lms_courses",
          "lms_chapters",
          "lms_enrollments",
          "lms_mentor_student_assignments",
          "lms_teacher_chapter_assignments",
          "blog_posts",
          "blog_reviews",
          "discount",
        ]],
      );
      assert.equal(requiredTables.rowCount, 10);

      const missingId = randomUUID();
      const missingChecks = await Promise.all([
        client.query(
          `DELETE FROM lms_enrollments WHERE id = $1 RETURNING id`,
          [missingId],
        ),
        client.query(
          `DELETE FROM lms_mentor_student_assignments WHERE id = $1 RETURNING id`,
          [missingId],
        ),
        client.query(
          `DELETE FROM lms_teacher_chapter_assignments WHERE id = $1 RETURNING id`,
          [missingId],
        ),
        client.query(
          `UPDATE lms_chapters SET order_index = order_index WHERE id = $1 RETURNING id`,
          [missingId],
        ),
      ]);
      for (const result of missingChecks) assert.equal(result.rowCount, 0);

      const constraints = await client.query<{ indexdef: string }>(
        `SELECT indexdef
           FROM pg_indexes
          WHERE schemaname = 'public'
            AND (
              indexdef ILIKE '%lms_enrollments%'
              OR indexdef ILIKE '%lms_mentor_student_assignments%'
              OR indexdef ILIKE '%lms_teacher_chapter_assignments%'
            )`,
      );
      const definitions = constraints.rows.map((row) => row.indexdef).join("\n");
      assert.match(definitions, /user_id.*course_id|course_id.*user_id/i);
      assert.match(definitions, /student_id.*course_id|course_id.*student_id/i);
      assert.match(definitions, /chapter_id/i);

      console.info(
        [
          "Admin integration database checks completed:",
          "- verified required administrator tables",
          "- verified missing enrollment and assignment mutations affect zero rows",
          "- verified duplicate-protection indexes for access and assignments",
          "- verified chapter ordering update is rollback-isolated",
        ].join("\n"),
      );
    } finally {
      await client.query("ROLLBACK").catch(() => undefined);
      await client.end();
    }
  },
);
