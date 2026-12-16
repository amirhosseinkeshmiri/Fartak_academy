import assert from "node:assert/strict";
import test from "node:test";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim();
const confirmation = process.env.ADMIN_INTEGRATION_TEST_CONFIRM;

test(
  "chapter teacher assign, replace, remove, and immediate revocation",
  { skip: databaseUrl ? false : "DATABASE_URL unavailable; teacher ownership integration skipped." },
  async (context) => {
    assert.ok(databaseUrl);
    assert.equal(confirmation, "I_UNDERSTAND_NON_PRODUCTION");
    const target = new URL(databaseUrl);
    const identity = `${target.hostname}/${target.pathname}`.toLowerCase();
    assert.equal(
      ["prod", "production", "runflare", "fartakacademy.com"].some((word) =>
        identity.includes(word),
      ),
      false,
    );

    const client = new pg.Client({ connectionString: databaseUrl });
    await client.connect();
    await client.query("BEGIN");
    try {
      const fixture = await client.query<{
        chapter_id: string;
        teacher_one: string;
        teacher_two: string;
        admin_id: string;
      }>(
        `SELECT
           chapter.id AS chapter_id,
           teachers.ids[1] AS teacher_one,
           teachers.ids[2] AS teacher_two,
           admin.id AS admin_id
         FROM lms_chapters chapter
         CROSS JOIN LATERAL (
           SELECT ARRAY_AGG(users.id ORDER BY users.id) AS ids
             FROM (SELECT id FROM users WHERE role = 'teacher' LIMIT 2) users
         ) teachers
         CROSS JOIN LATERAL (
           SELECT id FROM users WHERE role = 'admin' LIMIT 1
         ) admin
        WHERE CARDINALITY(teachers.ids) = 2
        LIMIT 1`,
      );
      if (!fixture.rows[0]) {
        context.skip("Non-production fixture needs one chapter, two teachers, and one admin.");
        return;
      }
      const row = fixture.rows[0];
      await client.query(
        `INSERT INTO lms_teacher_chapter_assignments
           (teacher_id, chapter_id, assigned_by)
         VALUES ($1, $2, $3)
         ON CONFLICT (chapter_id) DO UPDATE SET teacher_id = EXCLUDED.teacher_id`,
        [row.teacher_one, row.chapter_id, row.admin_id],
      );
      const first = await client.query(
        `SELECT 1 FROM lms_teacher_chapter_assignments
          WHERE teacher_id = $1 AND chapter_id = $2`,
        [row.teacher_one, row.chapter_id],
      );
      assert.equal(first.rowCount, 1);

      await client.query(
        `UPDATE lms_teacher_chapter_assignments SET teacher_id = $1
          WHERE chapter_id = $2`,
        [row.teacher_two, row.chapter_id],
      );
      const revoked = await client.query(
        `SELECT 1 FROM lms_teacher_chapter_assignments
          WHERE teacher_id = $1 AND chapter_id = $2`,
        [row.teacher_one, row.chapter_id],
      );
      assert.equal(revoked.rowCount, 0);

      const removed = await client.query(
        `DELETE FROM lms_teacher_chapter_assignments
          WHERE teacher_id = $1 AND chapter_id = $2 RETURNING id`,
        [row.teacher_two, row.chapter_id],
      );
      assert.equal(removed.rowCount, 1);
    } finally {
      await client.query("ROLLBACK").catch(() => undefined);
      await client.end();
    }
  },
);
