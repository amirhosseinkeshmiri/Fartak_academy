import assert from "node:assert/strict";
import test from "node:test";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim();
const confirmation = process.env.ADMIN_INTEGRATION_TEST_CONFIRM;
const REQUIRED_CONFIRMATION = "I_UNDERSTAND_NON_PRODUCTION";

function assertNonProductionTarget(connectionString: string): void {
  assert.equal(confirmation, REQUIRED_CONFIRMATION);
  const url = new URL(connectionString);
  const identity = `${url.hostname}/${url.pathname}`.toLowerCase();
  assert.equal(
    ["prod", "production", "runflare", "fartakacademy.com"].some((marker) =>
      identity.includes(marker),
    ),
    false,
  );
}

test(
  "assignment lifecycle migration runtime contract",
  { skip: databaseUrl ? false : "DATABASE_URL is unavailable; assignment integration scenarios skipped." },
  async () => {
    assert.ok(databaseUrl);
    assertNonProductionTarget(databaseUrl);
    const client = new pg.Client({ connectionString: databaseUrl });
    await client.connect();
    try {
      await client.query("BEGIN");
      const tables = await client.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
          WHERE table_schema = 'public'
            AND table_name = ANY($1::text[])`,
        [["lms_task_files", "lms_task_submission_revisions"]],
      );
      assert.equal(tables.rowCount, 2, "migration 021 must be applied");

      const duplicateRevisionConstraint = await client.query(
        `SELECT 1 FROM pg_indexes
          WHERE schemaname = 'public'
            AND tablename = 'lms_task_submission_revisions'
            AND indexdef ILIKE '%submission_id%revision_number%'`,
      );
      assert.ok((duplicateRevisionConstraint.rowCount ?? 0) > 0);

      const invalidRevision = await client.query(
        `SELECT COUNT(*)::int AS count
           FROM lms_task_submission_revisions
          WHERE revision_number < 1`,
      );
      assert.equal(invalidRevision.rows[0].count, 0);

      const unbackfilled = await client.query(
        `SELECT COUNT(*)::int AS count
           FROM lms_task_submissions submission
          WHERE (submission.content IS NOT NULL OR submission.file_url IS NOT NULL)
            AND NOT EXISTS (
              SELECT 1 FROM lms_task_submission_revisions revision
               WHERE revision.submission_id = submission.id
            )`,
      );
      assert.equal(unbackfilled.rows[0].count, 0);
    } finally {
      await client.query("ROLLBACK").catch(() => undefined);
      await client.end();
    }
  },
);
