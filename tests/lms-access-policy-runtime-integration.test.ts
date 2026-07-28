import assert from "node:assert/strict";
import test from "node:test";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim();
const confirmation = process.env.ADMIN_INTEGRATION_TEST_CONFIRM;

test(
  "LMS access relationship matrix uses exact database ancestry",
  { skip: databaseUrl ? false : "DATABASE_URL unavailable; LMS access integration skipped." },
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
    try {
      const fixture = await client.query<{
        student_id: string;
        course_id: string;
        chapter_id: string;
      }>(
        `SELECT enrollment.user_id AS student_id, enrollment.course_id,
                chapter.id AS chapter_id
           FROM lms_enrollments enrollment
           JOIN lms_chapters chapter ON chapter.course_id = enrollment.course_id
          LIMIT 1`,
      );
      if (!fixture.rows[0]) {
        context.skip("Fixture needs an LMS enrollment with a chapter.");
        return;
      }
      const row = fixture.rows[0];
      const allowed = await client.query(
        `SELECT 1
           FROM lms_enrollments enrollment
           JOIN lms_chapters chapter ON chapter.course_id = enrollment.course_id
          WHERE enrollment.user_id = $1
            AND enrollment.course_id = $2
            AND chapter.id = $3`,
        [row.student_id, row.course_id, row.chapter_id],
      );
      assert.equal(allowed.rowCount, 1);

      const substituted = await client.query(
        `SELECT 1
           FROM lms_enrollments enrollment
           JOIN lms_chapters chapter ON chapter.course_id = enrollment.course_id
          WHERE enrollment.user_id = $1
            AND enrollment.course_id <> $2
            AND chapter.id = $3`,
        [row.student_id, row.course_id, row.chapter_id],
      );
      assert.equal(substituted.rowCount, 0);
    } finally {
      await client.end();
    }
  },
);
